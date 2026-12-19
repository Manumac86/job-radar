"use server";

import {
  DISMISS_NOTE_MAX,
  DISMISS_REASON_IDS,
  cleanDismissReasons,
  summarizeDismissal,
} from "@job-radar/core/offers";
import {
  APPLY_REASONS,
  CONTACT_TYPES,
  createApplication,
  getOffer,
  scoreHistory,
  setTriage,
  snoozeOffer,
  unsnoozeOffer,
  RepostMergeError,
  markNotRepost,
  mergeRepost,
} from "@job-radar/db";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import {
  applyExclusionsNow,
  cleanCompanyList,
  currentExcludedCompanies,
  preferencesWithCompanies,
} from "@/lib/company-exclusions";
import { db } from "@/lib/db";
import { workerFetch } from "@/lib/worker";
import { saveProfileText } from "../../settings/actions";
import { cvOptions, cvSentFor, readPreferences } from "@/lib/profile";
import { applyReview, checkApply } from "@/lib/apply-review";
import { snoozeUntilDate, snoozeUntilDays } from "@/lib/snooze";
import { appTimeZone } from "@job-radar/core/time";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const id = z.number().int().positive();

function refresh(offerId: number) {
  revalidatePath(`/offers/${offerId}`);
  revalidatePath("/offers");
  revalidatePath("/pipeline");
  revalidatePath("/");
}

export async function shortlistOffer(offerId: number): Promise<ActionResult> {
  const offer = id.safeParse(offerId).success ? getOffer(db(), offerId) : undefined;
  if (!offer) return { ok: false, error: "Offer not found" };
  setTriage(db(), offerId, "shortlisted");
  // Stories from the owner's bank are suggested in the background, unless some exist
  // (interview-story-bank D3); the worker makes no call when the bank is empty.
  after(() => workerFetch(`/offers/${offerId}/stories?when=shortlist`, { method: "POST" }));
  // Shortlisting researches the company unless a recent profile exists (company-research spec).
  if (offer.companyId) {
    const companyId = offer.companyId;
    after(() =>
      workerFetch(`/companies/${companyId}/research?reason=shortlist`, {
        method: "POST",
        body: JSON.stringify({ offerId }),
      }),
    );
  }
  refresh(offerId);
  return { ok: true, message: "Shortlisted" };
}

export async function restoreOffer(offerId: number): Promise<ActionResult> {
  if (!getOffer(db(), offerId)) return { ok: false, error: "Offer not found" };
  setTriage(db(), offerId, "new");
  refresh(offerId);
  return { ok: true, message: "Moved back to new" };
}

const dismissInput = z.object({
  reasons: z.array(z.enum(DISMISS_REASON_IDS)).max(DISMISS_REASON_IDS.length),
  note: z.string().trim().max(DISMISS_NOTE_MAX),
  learn: z.boolean(),
  hideCompany: z.boolean().default(false),
});

/** Dismiss with structured reasons (offer-feedback spec); they teach the scoring. */
export async function dismissOffer(
  offerId: number,
  input: z.input<typeof dismissInput>,
): Promise<ActionResult> {
  const r = dismissInput.safeParse(input);
  const offer = id.safeParse(offerId).success ? getOffer(db(), offerId) : undefined;
  if (!r.success || !offer) return { ok: false, error: "Invalid request" };
  const reasons = cleanDismissReasons(r.data.reasons);
  const note = r.data.note || null;
  setTriage(db(), offerId, "dismissed", summarizeDismissal(reasons, note), {
    reasons,
    note,
    learnable: r.data.learn,
  });
  // Suggestions update now; learning starts once enough dismissals are pending.
  after(() => workerFetch("/learning/feedback-added", { method: "POST" }));
  refresh(offerId);
  if (r.data.hideCompany && reasons.includes("company")) {
    const hidden = await hideCompanyOffers(offerId);
    if (!hidden.ok) return { ok: false, error: `Dismissed, but hiding failed: ${hidden.error}` };
    // The dismissed offer leaves the list too, so it counts (redesign D3).
    const n = hidden.hidden + 1;
    return {
      ok: true,
      message: `${n} offer${n === 1 ? "" : "s"} from ${offer.companyName} hidden`,
    };
  }
  revalidatePath("/settings");
  return {
    ok: true,
    message: r.data.learn ? "Dismissed. Job Radar will learn from it." : "Dismissed",
  };
}

/** The owner sent the application by hand; this only records it. */
const applyInput = z.object({
  draftId: z.number().int().positive().nullable(),
  cv: z.string().min(1).max(80).nullable(),
  contact: z.enum(CONTACT_TYPES).nullable(),
  reason: z.enum(APPLY_REASONS).nullable(),
  /** Whether the dialog showed the recruiter view; a mismatch means the page is stale. */
  reviewShown: z.boolean(),
});

/**
 * "Mark as applied" (apply-with-context D1): the same answers the dialog asks for are required
 * here, so a stale form cannot skip them. Nothing is ever blocked by the score itself.
 */
export async function markApplied(
  offerId: number,
  input: z.input<typeof applyInput>,
): Promise<ActionResult> {
  const r = applyInput.safeParse(input);
  if (!r.success) return { ok: false, error: "Invalid request" };
  if (!id.safeParse(offerId).success || !getOffer(db(), offerId))
    return { ok: false, error: "Offer not found" };
  const { draftId, contact } = r.data;
  const variantsExist = cvOptions().length > 1;
  const threshold = readPreferences().prefs?.scoring.apply_review_below ?? 65;
  const review = applyReview(scoreHistory(db(), offerId)[0], threshold);
  const checked = checkApply({
    ...r.data,
    review,
    variantsExist,
    cvExists: (cvId) => Boolean(cvSentFor(cvId)),
  });
  if (!checked.ok) return checked;
  const cv = variantsExist && r.data.cv ? cvSentFor(r.data.cv) : null;
  try {
    createApplication(db(), {
      offerId,
      sentDraftId: draftId,
      cv,
      contactType: contact,
      applyReason: checked.reason as (typeof APPLY_REASONS)[number] | null,
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not create the application",
    };
  }
  refresh(offerId);
  return { ok: true, message: "Marked as applied" };
}

export async function generateDraft(
  offerId: number,
  instruction: string,
  cvVariantId: string | null = null,
): Promise<ActionResult> {
  const r = z.string().trim().max(500).safeParse(instruction);
  if (!r.success) return { ok: false, error: "Instruction is too long" };
  if (cvVariantId && !cvSentFor(cvVariantId))
    return { ok: false, error: "That CV variant no longer exists" };
  const res = await workerFetch(`/offers/${offerId}/drafts`, {
    method: "POST",
    body: JSON.stringify({ instruction: r.data || null, cvVariantId }),
  });
  if (!res.ok) return { ok: false, error: res.error };
  refresh(offerId);
  return { ok: true, message: "New draft version ready" };
}

/** Rescore one offer (A-0073); during a scoring pause it waits for the pause to end. */
export async function rescoreOffer(offerId: number): Promise<ActionResult> {
  const res = await workerFetch<{ queued: boolean; pausedUntil: string | null }>(
    `/offers/${offerId}/score`,
    { method: "POST" },
  );
  if (!res.ok) return { ok: false, error: res.error };
  refresh(offerId);
  return {
    ok: true,
    message: res.data.queued
      ? "Queued for scoring"
      : "Scoring is paused; this offer will be scored when it resumes",
  };
}

/** Adds the offer's company to keywords.exclude_companies; returns how many open offers it hid. */
async function hideCompanyOffers(
  offerId: number,
): Promise<{ ok: true; hidden: number } | { ok: false; error: string }> {
  const offer = getOffer(db(), offerId);
  if (!offer) return { ok: false, error: "Offer not found" };
  const list = cleanCompanyList([...currentExcludedCompanies(), offer.companyName]);
  const updated = preferencesWithCompanies(list);
  if (!updated.ok) return { ok: false, error: updated.errors.join("; ") };
  const saved = await saveProfileText({ preferences: updated.text });
  if (!saved.ok) return saved;
  const { hidden } = applyExclusionsNow(list);
  refresh(offerId);
  revalidatePath("/settings");
  return { ok: true, hidden };
}

/** Hides every open offer of the offer's company. */
export async function hideCompany(offerId: number): Promise<ActionResult> {
  const offer = getOffer(db(), offerId);
  if (!offer) return { ok: false, error: "Offer not found" };
  const r = await hideCompanyOffers(offerId);
  if (!r.ok) return r;
  return {
    ok: true,
    message: `${r.hidden} offer${r.hidden === 1 ? "" : "s"} from ${offer.companyName} hidden`,
  };
}

/** Undo of hiding a company from Dismiss (redesign D3): its offers come back. */
export async function unhideCompany(offerId: number): Promise<ActionResult> {
  const offer = getOffer(db(), offerId);
  if (!offer) return { ok: false, error: "Offer not found" };
  const name = offer.companyName.trim().toLowerCase();
  const list = cleanCompanyList(
    currentExcludedCompanies().filter((c) => c.trim().toLowerCase() !== name),
  );
  const updated = preferencesWithCompanies(list);
  if (!updated.ok) return { ok: false, error: updated.errors.join("; ") };
  const saved = await saveProfileText({ preferences: updated.text });
  if (!saved.ok) return saved;
  const { restored } = applyExclusionsNow(list);
  // Undo also takes back the dismissal that hid the company, so the count matches the toast
  // that offered it (redesign review).
  const back = restored + (getOffer(db(), offerId)?.triage === "dismissed" ? 1 : 0);
  if (back > restored) setTriage(db(), offerId, "new");
  refresh(offerId);
  revalidatePath("/settings");
  return {
    ok: true,
    message: `${back} offer${back === 1 ? "" : "s"} from ${offer.companyName} back`,
  };
}

/** "Research company" / "Refresh" / "Retry" on the Company card. */
export async function researchCompany(offerId: number, force = false): Promise<ActionResult> {
  const offer = id.safeParse(offerId).success ? getOffer(db(), offerId) : undefined;
  if (!offer?.companyId) return { ok: false, error: "Offer not found" };
  const res = await workerFetch<{ outcome: "active" | "fresh" | "queued"; error: string | null }>(
    `/companies/${offer.companyId}/research?reason=manual${force ? "&force=1" : ""}`,
    { method: "POST", body: JSON.stringify({ offerId }) },
  );
  if (!res.ok) return { ok: false, error: res.error };
  refresh(offerId);
  const message =
    res.data.outcome === "fresh"
      ? "This company was researched recently"
      : res.data.outcome === "active"
        ? "Research is already running"
        : "Researching company…";
  return { ok: true, message };
}

const snoozeInput = z.union([
  z.object({ days: z.number().int().min(1).max(365) }),
  z.object({ date: z.string().max(10) }),
]);

/** Snooze until a day (redesign D5): the state is kept and no model is called. */
export async function snoozeOfferAction(
  offerId: number,
  input: z.input<typeof snoozeInput>,
): Promise<ActionResult> {
  const r = snoozeInput.safeParse(input);
  const offer = id.safeParse(offerId).success ? getOffer(db(), offerId) : undefined;
  if (!r.success || !offer) return { ok: false, error: "Invalid request" };
  if (offer.triage !== "new" && offer.triage !== "shortlisted")
    return { ok: false, error: "Only new or shortlisted offers can be snoozed" };
  const now = new Date();
  const until =
    "days" in r.data
      ? snoozeUntilDays(r.data.days, now, appTimeZone())
      : snoozeUntilDate(r.data.date, now, appTimeZone());
  if (!until) return { ok: false, error: "Pick a date after today" };
  snoozeOffer(db(), offerId, until);
  refresh(offerId);
  return {
    ok: true,
    message: `Snoozed until ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: appTimeZone() }).format(until)}`,
  };
}

export async function unsnoozeOfferAction(offerId: number): Promise<ActionResult> {
  if (!id.safeParse(offerId).success || !getOffer(db(), offerId))
    return { ok: false, error: "Offer not found" };
  unsnoozeOffer(db(), offerId);
  refresh(offerId);
  return { ok: true, message: "Back in the offers to review" };
}

/** Merges two offers as one reposted role; the earlier one is kept (conversations-and-reposts D4). */
export async function mergeAsRepost(
  offerId: number,
  otherId: number,
): Promise<{ ok: true; message: string; href: string } | { ok: false; error: string }> {
  if (!Number.isInteger(offerId) || !Number.isInteger(otherId))
    return { ok: false, error: "Invalid request" };
  try {
    const { kept } = mergeRepost(db(), offerId, otherId);
    refresh(kept);
    return { ok: true, message: "Merged as one role", href: `/offers/${kept}` };
  } catch (err) {
    if (err instanceof RepostMergeError) return { ok: false, error: err.message };
    throw err;
  }
}

/** "Not the same": the pair is not suggested again. */
export async function keepApartFromRepost(offerId: number, otherId: number): Promise<ActionResult> {
  if (!Number.isInteger(offerId) || !Number.isInteger(otherId))
    return { ok: false, error: "Invalid request" };
  markNotRepost(db(), offerId, otherId);
  refresh(offerId);
  return { ok: true, message: "Kept apart" };
}
