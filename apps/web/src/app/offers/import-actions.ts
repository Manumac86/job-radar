"use server";

import { appTimeZone, zonedTimeToUtc } from "@job-radar/core/time";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { workerFetch } from "@/lib/worker";

export type ImportActionResult =
  | { ok: true; offerId: number; message: string }
  | { ok: false; error: string; needsText?: boolean };

const input = z.object({
  url: z.string().trim().min(8, "Paste the offer link").max(2000),
  text: z.string().max(30_000).optional(),
  applied: z.boolean(),
  appliedDate: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.literal("")]).optional(),
});

/** Offers → "Add from link": the worker reads the public page and stores the offer. */
export async function importOfferFromLink(
  form: z.input<typeof input>,
): Promise<ImportActionResult> {
  const parsed = input.safeParse(form);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid" };
  const f = parsed.data;
  const appliedAt = f.applied
    ? f.appliedDate
      ? zonedTimeToUtc(
          ...(f.appliedDate.split("-").map(Number) as [number, number, number]),
          12,
          0,
          appTimeZone(),
        ).toISOString()
      : new Date().toISOString()
    : null;
  const res = await workerFetch<{
    offerId: number;
    existed: boolean;
    applicationId: number | null;
    queued: boolean;
    waiting: boolean;
  }>("/offers/import", {
    method: "POST",
    body: JSON.stringify({ url: f.url, text: f.text?.trim() || null, appliedAt }),
  });
  if (!res.ok)
    return {
      ok: false,
      error: res.error,
      needsText: res.status === 422 && /paste/i.test(res.error),
    };
  revalidatePath("/offers");
  revalidatePath("/pipeline");
  revalidatePath("/");
  const { offerId, existed, applicationId, queued, waiting } = res.data;
  const what = existed ? "Already in Job Radar" : "Offer added";
  // "Scoring it now" only when the worker is scoring it; a scored offer keeps its score (A-0072).
  const scoring = queued
    ? "; scoring it now"
    : waiting
      ? "; it will be scored when scoring resumes"
      : "";
  return {
    ok: true,
    offerId,
    message: applicationId ? `${what} and marked as applied` : `${what}${scoring}`,
  };
}

export interface CsvImportCounts {
  found: number;
  new: number;
  duplicates: number;
  filtered: number;
  invalid: number;
  applications: number;
}

export type CsvImportResult = { ok: true; counts: CsvImportCounts } | { ok: false; error: string };

const MAX_CSV_BYTES = 5 * 1024 * 1024;

/** Offers → Import → SimpleApply CSV: the file's text goes to the worker; nothing is fetched. */
export async function importSimpleApplyCsv(form: FormData): Promise<CsvImportResult> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0)
    return { ok: false, error: "Choose the CSV file exported from SimpleApply" };
  if (file.size > MAX_CSV_BYTES) return { ok: false, error: "The file is larger than 5 MB" };
  const res = await workerFetch<CsvImportCounts>("/offers/import-csv", {
    method: "POST",
    headers: { "content-type": "text/csv" },
    body: await file.text(),
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath("/offers");
  revalidatePath("/pipeline");
  revalidatePath("/");
  return { ok: true, counts: res.data };
}

export interface PostPreviewView {
  link: string | null;
  company: {
    name: string;
    website: string | null;
    known: { id: number; name: string; targetStatus: string | null } | null;
  } | null;
  roles: {
    title: string;
    location: string | null;
    applyUrl: string | null;
    knownOfferId: number | null;
  }[];
  otherCompanies: boolean;
}

/** Offers → Import → "From a post": one model call reads the post; nothing is saved yet. */
export async function previewHiringPost(input: {
  text: string;
  link: string;
}): Promise<{ ok: true; preview: PostPreviewView } | { ok: false; error: string }> {
  const text = input.text.trim();
  if (!text) return { ok: false, error: "Paste the text of the post" };
  const res = await workerFetch<PostPreviewView>("/offers/post/preview", {
    method: "POST",
    body: JSON.stringify({ text: text.slice(0, 12_000), link: input.link.trim() || null }),
  });
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, preview: res.data };
}

export interface PostSaveInput {
  text: string;
  link: string | null;
  company: { name: string; website: string | null };
  roles: {
    title: string;
    location: string | null;
    applyUrl: string | null;
    action: "offer" | "link" | "skip";
  }[];
  addTarget: boolean;
}

/** Saves the edited preview: offers, the company as a target, and the hiring post entry. */
export async function saveHiringPost(input: PostSaveInput): Promise<
  | {
      ok: true;
      message: string;
      companyId: number;
      offerIds: number[];
      errors: { title: string; error: string }[];
    }
  | { ok: false; error: string }
> {
  const res = await workerFetch<{
    company: { id: number; name: string; targetStatus: string | null };
    offers: { title: string; offerId: number; existed: boolean }[];
    errors: { title: string; error: string }[];
  }>("/offers/post/save", { method: "POST", body: JSON.stringify(input) });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath("/offers");
  revalidatePath("/companies");
  revalidatePath("/");
  const { company, offers, errors } = res.data;
  const added = offers.filter((o) => !o.existed).length;
  const known = offers.length - added;
  const parts = [
    added ? `${added} offer${added === 1 ? "" : "s"} added` : "",
    known ? `${known} already in Job Radar` : "",
    input.addTarget ? `${company.name} is a target` : "",
  ].filter(Boolean);
  return {
    ok: true,
    message: parts.join(" · ") || "Saved",
    companyId: company.id,
    offerIds: offers.map((o) => o.offerId),
    errors,
  };
}
