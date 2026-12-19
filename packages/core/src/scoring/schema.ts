import { z } from "zod";

const sub = z.number().int().min(0).max(100);

/**
 * Facts about where the owner may take the job (work-eligibility D2). The model only extracts
 * them; fixed rules (rules.ts) decide the status, the cap and the penalty.
 */
export const eligibilitySignalsSchema = z
  .object({
    restricted_to: z
      .array(z.string())
      .max(10)
      .describe(
        "Countries/regions where the offer explicitly requires residency or the right to work; empty if none",
      ),
    sponsorship: z
      .enum(["offered", "refused", "not_stated"])
      .describe("Whether the offer says it sponsors a work visa"),
    relocation_support: z
      .boolean()
      .describe("True when the offer says the company helps with relocation"),
    remote_scope: z
      .enum(["worldwide", "regions", "countries", "not_stated"])
      .describe(
        "Where a remote hire may live: anywhere, listed regions or time zones, listed countries, or not stated",
      ),
    remote_regions: z
      .array(z.string().max(60))
      .max(10)
      .describe(
        "Regions, countries or time-zone overlaps the remote work is open to, e.g. Europe, EMEA, CET +-2h, US time zones",
      ),
    office_first: z.boolean().describe("True when the role expects office attendance most days"),
    job_countries: z
      .array(z.string().max(60))
      .max(10)
      .describe("Countries the job is located in, as country names; empty if none is stated"),
    evidence: z
      .array(z.string().max(160))
      .max(3)
      .describe(
        "Up to three short sentences copied word for word from the offer that support these facts",
      ),
  })
  .strict();

export type EligibilitySignals = z.infer<typeof eligibilitySignalsSchema>;

/** Most must-haves listed per offer (recruiter-lens-fit D1). */
export const MAX_CRITICAL_REQUIREMENTS = 8;

/** One must-have of the offer, as a recruiter would check it (recruiter-lens-fit D1). */
export const criticalRequirementSchema = z
  .object({
    requirement: z
      .string()
      .min(2)
      .max(120)
      .describe("A short noun phrase, e.g. Kubernetes in production"),
    status: z.enum(["met", "partial", "missing"]),
    evidence: z
      .string()
      .max(200)
      .nullable()
      .describe(
        "For met or partial: words copied from the candidate CV that show it; null when missing",
      ),
  })
  .strict();

export type CriticalRequirement = z.infer<typeof criticalRequirementSchema>;

/** Where a reason comes from (cited-generated-text D1). */
export const REASON_SOURCES = ["offer", "cv"] as const;
export type ReasonSource = (typeof REASON_SOURCES)[number];
/** Most reasons per score (cited-generated-text D1). */
export const MAX_REASONS = 3;

/** One reason for the score, with the words of its source (cited-generated-text D1). */
export const scoreReasonSchema = z
  .object({
    text: z.string().min(3).max(140).describe("One sentence, at most 140 characters"),
    source: z.enum(REASON_SOURCES).describe("offer or cv: where the quote is copied from"),
    quote: z
      .string()
      .max(200)
      .nullable()
      .describe("Words copied exactly from that source that back the reason; null if none"),
  })
  .strict();
export type ScoreReason = z.infer<typeof scoreReasonSchema>;

/** A red flag with the offer's own words when it comes from the offer (cited-generated-text D3). */
export const redFlagSchema = z
  .object({
    text: z.string().min(2).max(160),
    quote: z
      .string()
      .max(200)
      .nullable()
      .describe("Words copied exactly from the offer that show it; null if none"),
  })
  .strict();
export type RedFlag = z.infer<typeof redFlagSchema>;

/** What the model must return. `.strict()` rejects any extra field. */
export const modelScoreSchema = z
  .object({
    overall: sub.describe("Overall fit 0-100 for this owner"),
    skills_fit: sub,
    seniority_fit: sub,
    rate_fit: sub.describe("50 when the rate is not stated"),
    location_fit: sub.describe("Location and time-zone eligibility"),
    engagement_fit: sub,
    summary: z
      .string()
      .min(10)
      .max(160)
      .describe("The verdict in one line, at most 160 characters"),
    reasons: z
      .array(scoreReasonSchema)
      .max(MAX_REASONS)
      .describe("At most 3 reasons for the score, each backed by words from the offer or the CV"),
    red_flags: z.array(redFlagSchema).max(10),
    service_lines: z
      .array(z.string())
      .max(5)
      .describe("Matching service line ids from the profile"),
    transferable_fit: sub.describe(
      "Experience that is not a direct match but carries over to this role",
    ),
    domain_fit: sub.describe("Knowledge of the offer's industry or product domain"),
    critical_requirements: z
      .array(criticalRequirementSchema)
      .max(MAX_CRITICAL_REQUIREMENTS)
      .describe("The offer's stated must-haves, at most 8; empty when it states none"),
    is_leadership: z.boolean().describe("CTO, Head/VP of Engineering or Engineering Manager role"),
    eligibility: eligibilitySignalsSchema,
    company: z
      .object({
        stage: z
          .enum([
            "pre-seed",
            "seed",
            "series-a",
            "series-b",
            "series-c",
            "later",
            "public",
            "unknown",
          ])
          .describe("Funding stage if stated or clearly implied"),
        engineering_team_size: z.number().int().nonnegative().nullable(),
      })
      .strict(),
  })
  .strict();

/** CV variant recommendation, requested only when the owner has variants (cv-variants D2). */
export const cvRecommendationSchema = z
  .object({
    recommended: z.string().describe("Id of the CV variant to send for this offer"),
    reason: z.string().max(200).describe("One sentence: why this variant fits the offer"),
    gaps: z
      .array(z.string().max(120))
      .max(5)
      .describe(
        "Offer requirements the master CV supports but the recommended variant does not show",
      ),
  })
  .strict();

export const modelScoreWithCvSchema = modelScoreSchema
  .extend({ cv: cvRecommendationSchema })
  .strict();

export type CvRecommendation = z.infer<typeof cvRecommendationSchema>;
export type ModelScore = z.infer<typeof modelScoreSchema> & { cv?: CvRecommendation };
