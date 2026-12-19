/**
 * Version of the score fields, prompt and rules (job-scoring "Scoring version"). Scores made
 * before work-eligibility are version 1, work-eligibility is 2, recruiter-lens-fit is 3, cited-generated-text is 4. Raise
 * it whenever those change.
 */
export const SCORING_VERSION = 4;
/** The first version whose scores carry the recruiter-lens sub-scores (recruiter-lens-fit). */
export const RECRUITER_LENS_VERSION = 3;
