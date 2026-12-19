import { ELIGIBILITY_LABELS, type EligibilityStatus } from "./eligibility";

/** The parts of a score the apply review reads (apply-with-context D2). */
export interface ReviewScore {
  overall: number;
  eligibility?: string | null;
  eligibilityEvidence?: string[] | null;
  capReason?: string | null;
  criticalRequirements?: { requirement: string; status: "met" | "partial" | "missing" }[] | null;
}

export interface ApplyReview {
  score: number;
  threshold: number;
  /** Eligibility label and its first quote, when the score has one. */
  eligibility: { status: EligibilityStatus; label: string; quote: string | null } | null;
  /** Why the score was capped, in words, when it was. */
  capNote: string | null;
  /** Up to three must-haves a recruiter will miss: missing first, then partly met. */
  misses: { requirement: string; status: "missing" | "partial" }[];
}

const NOT_ELIGIBLE: readonly string[] = ["not_eligible", "likely_not_eligible"];
const CAP_NOTES: Record<string, string> = {
  rate: "The stated rate is below your minimum",
  right_to_work: "It requires a right to work you do not have",
};

/**
 * The recruiter view shown by "Mark as applied", or null when it does not apply: the score is
 * at or above the review level and the offer is not (likely) ineligible. With no score there
 * is nothing to review.
 */
export function applyReview(
  score: ReviewScore | null | undefined,
  threshold: number,
): ApplyReview | null {
  if (!score) return null;
  const ineligible = NOT_ELIGIBLE.includes(score.eligibility ?? "");
  if (score.overall >= threshold && !ineligible) return null;
  const status = score.eligibility as EligibilityStatus | null | undefined;
  const items = score.criticalRequirements ?? [];
  const misses = [
    ...items.filter((i) => i.status === "missing"),
    ...items.filter((i) => i.status === "partial"),
  ]
    .slice(0, 3)
    .map((i) => ({ requirement: i.requirement, status: i.status as "missing" | "partial" }));
  return {
    score: score.overall,
    threshold,
    eligibility: status
      ? {
          status,
          label: ELIGIBILITY_LABELS[status] ?? status,
          quote: score.eligibilityEvidence?.[0] ?? null,
        }
      : null,
    capNote: score.capReason ? (CAP_NOTES[score.capReason] ?? null) : null,
    misses,
  };
}

/** What "Mark as applied" must have before it confirms (apply-with-context D1). */
export interface ApplyForm {
  /** CV variants exist, so the CV sent must be chosen. */
  variantsExist: boolean;
  cv: string | null;
  contact: string | null;
  /** The recruiter view is shown, so a reason must be chosen. */
  reviewShown: boolean;
  reason: string | null;
}

/** The first missing answer, in words, or null when the form is complete. */
export function applyFormProblem(f: ApplyForm): string | null {
  if (f.variantsExist && !f.cv) return "Choose the CV you sent";
  if (!f.contact) return "Choose the contact you made";
  if (f.reviewShown && !f.reason) return "Choose why you apply anyway";
  return null;
}

export const REVIEW_CHANGED =
  "The score changed since you opened this. Reload the page to see what a recruiter will see.";

/**
 * The server's check of "Mark as applied" (apply-with-context D1): the same answers as the
 * dialog, decided again from the current score, so a stale form cannot skip them. When the
 * dialog did not show the recruiter view but the current score needs it, the owner is told to
 * reload rather than asked for an answer the dialog never offered.
 */
export function checkApply(input: {
  cv: string | null;
  contact: string | null;
  reason: string | null;
  /** Whether the dialog showed the recruiter view when it was opened. */
  reviewShown: boolean;
  /** The recruiter view from the current score, or null. */
  review: ApplyReview | null;
  variantsExist: boolean;
  cvExists: (id: string) => boolean;
}): { ok: true; reason: string | null } | { ok: false; error: string } {
  if (input.review && !input.reviewShown) return { ok: false, error: REVIEW_CHANGED };
  const problem = applyFormProblem({
    variantsExist: input.variantsExist,
    cv: input.cv,
    contact: input.contact,
    reviewShown: Boolean(input.review),
    reason: input.reason,
  });
  if (problem) return { ok: false, error: problem };
  if (input.variantsExist && input.cv && !input.cvExists(input.cv))
    return { ok: false, error: "That CV variant no longer exists" };
  return { ok: true, reason: input.review ? input.reason : null };
}
