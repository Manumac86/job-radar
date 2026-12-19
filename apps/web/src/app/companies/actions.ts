"use server";

import { normalizeCompany } from "@job-radar/core";
import { parseCompanyLines } from "@job-radar/core/companies";
import {
  ATS_KINDS,
  HIRING_ROUTES,
  TARGET_MARKETS,
  TARGET_STATUSES,
  YES_NO,
  addTargetCompany,
  companiesByNames,
  getCompany,
  mergeCompanies,
  updateCompany,
} from "@job-radar/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { workerFetch } from "@/lib/worker";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

function refresh(id?: number) {
  revalidatePath("/companies");
  if (id) revalidatePath(`/companies/${id}`);
  revalidatePath("/offers");
}

export interface PastePreviewRow {
  name: string;
  website: string | null;
  /** The company already in Job Radar under this name or an alias, if any. */
  existing: { id: number; name: string; target: boolean } | null;
}

/** Reads pasted lines and says which ones are already known (target-companies D7). */
export async function previewCompanies(text: string): Promise<PastePreviewRow[]> {
  // One row per company as Job Radar matches names ("Fabrikam" and "Fabrikam Inc" are one).
  const seen = new Set<string>();
  const rows = parseCompanyLines(String(text).slice(0, 20_000))
    .filter((r) => {
      const n = normalizeCompany(r.name);
      if (seen.has(n)) return false;
      seen.add(n);
      return true;
    })
    .slice(0, 200);
  const known = companiesByNames(
    db(),
    rows.map((r) => normalizeCompany(r.name)),
  );
  return rows.map((r) => {
    const c = known.get(normalizeCompany(r.name));
    return {
      ...r,
      existing: c ? { id: c.id, name: c.name, target: c.targetStatus !== null } : null,
    };
  });
}

const addInput = z.object({
  rows: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(200),
        website: z.string().max(500).nullable(),
      }),
    )
    .max(200),
  market: z.enum(TARGET_MARKETS).nullable(),
});

/** Adds the new companies as researching; known ones are not duplicated. */
export async function addCompanies(input: z.input<typeof addInput>): Promise<ActionResult> {
  const r = addInput.safeParse(input);
  if (!r.success) return { ok: false, error: "Invalid request" };
  let created = 0;
  let targeted = 0;
  for (const row of r.data.rows) {
    const res = addTargetCompany(db(), {
      name: row.name,
      normalizedName: normalizeCompany(row.name),
      website: row.website,
      market: r.data.market ?? undefined,
    });
    if (res.created) created++;
    else targeted++;
  }
  refresh();
  const parts = [
    created ? `${created} added` : "",
    targeted ? `${targeted} already known, now a target` : "",
  ].filter(Boolean);
  return { ok: true, message: parts.join(", ") || "Nothing to add" };
}

const optional = (s: z.ZodString) => s.nullable().transform((v) => (v?.trim() ? v.trim() : null));
const patchInput = z.object({
  website: optional(z.string().max(500)),
  careersUrl: optional(z.string().max(500)),
  ats: z.enum(ATS_KINDS).nullable(),
  atsSlug: optional(z.string().max(120)),
  pollBoard: z.boolean(),
  hqCountry: optional(z.string().max(80)),
  hqCity: optional(z.string().max(80)),
  sector: optional(z.string().max(120)),
  size: optional(z.string().max(60)),
  workMode: optional(z.string().max(60)),
  fit: z.number().int().min(1).max(5).nullable(),
  fitReason: optional(z.string().max(500)),
  hiringRoute: z.enum(HIRING_ROUTES).nullable(),
  remoteFromHome: z.enum(YES_NO).nullable(),
  sponsorship: z.enum(YES_NO).nullable(),
  relocation: z.enum(YES_NO).nullable(),
  hiringEvidence: z.record(z.string(), z.string().max(500)),
  note: optional(z.string().max(4000)),
  market: z.enum(TARGET_MARKETS).nullable(),
  targetStatus: z.enum(TARGET_STATUSES).nullable(),
});

export async function saveCompany(id: number, input: unknown): Promise<ActionResult> {
  const r = patchInput.safeParse(input);
  if (!r.success || !getCompany(db(), id))
    return {
      ok: false,
      error: r.success ? "Company not found" : (r.error.issues[0]?.message ?? "Invalid"),
    };
  const evidence = Object.fromEntries(
    Object.entries(r.data.hiringEvidence).filter(([, v]) => v.trim()),
  );
  updateCompany(db(), id, { ...r.data, hiringEvidence: evidence });
  refresh(id);
  return { ok: true, message: "Saved" };
}

/** Merges another company into this one (target-companies D5). */
export async function mergeInto(keepId: number, mergeId: number): Promise<ActionResult> {
  const merge = getCompany(db(), mergeId);
  if (!merge || !getCompany(db(), keepId)) return { ok: false, error: "Company not found" };
  try {
    mergeCompanies(db(), keepId, mergeId);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Merge failed" };
  }
  refresh(keepId);
  return { ok: true, message: `${merge.name} merged` };
}

/** "Check board": one read of the saved board through the worker (ats-target-companies D3). */
export async function checkBoard(id: number): Promise<ActionResult> {
  const r = await workerFetch<{ openRoles: number | null; error: string | null }>(
    `/companies/${id}/check-board`,
    { method: "POST" },
  );
  refresh(id);
  if (!r.ok) return { ok: false, error: r.error };
  if (r.data.error) return { ok: false, error: `Board not read: ${r.data.error}` };
  const n = r.data.openRoles ?? 0;
  return { ok: true, message: `${n} open ${n === 1 ? "role" : "roles"} on the board` };
}
