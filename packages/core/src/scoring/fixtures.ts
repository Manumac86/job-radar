// Fictional score helpers for tests, fakes and test mode (recruiter-lens-fit 1.5).
import type { ModelScore } from "./schema";

/**
 * Every sub-score at `overall` and no must-haves listed, so Job Radar's weighted overall equals
 * the model's own overall whatever the weights.
 */
export function uniformSubScores(
  overall: number,
): Pick<
  ModelScore,
  | "skills_fit"
  | "seniority_fit"
  | "rate_fit"
  | "location_fit"
  | "engagement_fit"
  | "transferable_fit"
  | "domain_fit"
  | "critical_requirements"
> {
  return {
    skills_fit: overall,
    seniority_fit: overall,
    rate_fit: overall,
    location_fit: overall,
    engagement_fit: overall,
    transferable_fit: overall,
    domain_fit: overall,
    critical_requirements: [],
  };
}
