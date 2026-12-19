// Recruiter lens (recruiter-lens-fit D1, D2): CV evidence for must-haves, their coverage and
// Job Radar's weighted overall. Pure and deterministic; the model only extracts.
import { quoteIn } from "../text/quote";
import { DEFAULT_SCORE_WEIGHTS, type ScoreWeights } from "../profile/schema";
import type { CriticalRequirement, ModelScore } from "./schema";

/**
 * Met and partly met must-haves keep their evidence only when it appears in the master CV,
 * after whitespace and case folding; otherwise they become partly met with no evidence (D2).
 */
export function checkCvEvidence(
  items: readonly CriticalRequirement[],
  cv: string,
): CriticalRequirement[] {
  return items.map((item) => {
    if (item.status === "missing") return { ...item, evidence: null };
    if (quoteIn(item.evidence, cv)) return item;
    return { ...item, status: "partial", evidence: null };
  });
}

/** The score with its must-haves checked against the master CV. */
export function withCvEvidence(score: ModelScore, cv: string): ModelScore {
  return { ...score, critical_requirements: checkCvEvidence(score.critical_requirements, cv) };
}

/** 100 × (met + half of partly met) ÷ listed, or the skills sub-score with none listed (D1). */
export function criticalCoverage(
  items: readonly Pick<CriticalRequirement, "status">[],
  skillsFit: number,
): number {
  if (!items.length) return skillsFit;
  const met = items.filter((i) => i.status === "met").length;
  const partial = items.filter((i) => i.status === "partial").length;
  return Math.round((100 * (met + 0.5 * partial)) / items.length);
}

export type SubScores = Pick<
  ModelScore,
  | "skills_fit"
  | "seniority_fit"
  | "rate_fit"
  | "location_fit"
  | "engagement_fit"
  | "transferable_fit"
  | "domain_fit"
>;

/** Σ wᵢ × subᵢ ÷ Σ wᵢ, rounded (D1). Weights that sum to 0 fall back to the defaults. */
export function weightedOverall(
  subs: SubScores,
  coverage: number,
  weights: ScoreWeights = DEFAULT_SCORE_WEIGHTS,
): number {
  const w = Object.values(weights).some((v) => v > 0) ? weights : DEFAULT_SCORE_WEIGHTS;
  const parts: [number, number][] = [
    [w.critical, coverage],
    [w.skills, subs.skills_fit],
    [w.seniority, subs.seniority_fit],
    [w.transferable, subs.transferable_fit],
    [w.domain, subs.domain_fit],
    [w.location, subs.location_fit],
    [w.engagement, subs.engagement_fit],
    [w.rate, subs.rate_fit],
  ];
  const total = parts.reduce((t, [wi]) => t + wi, 0);
  return Math.round(parts.reduce((t, [wi, v]) => t + wi * v, 0) / total);
}
