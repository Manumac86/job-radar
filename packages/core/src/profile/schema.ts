import { z } from "zod";
import type { InterviewBank } from "../interview/bank";
import type { CvVariant } from "./variants";

const nonEmpty = z.string().trim().min(1, "must not be empty");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'must be a 24-hour time like "08:30"');
const linkBaseUrl = z
  .string()
  .trim()
  .refine(isWebAddress, "must be an address starting with http:// or https://")
  .refine(
    isBareAddress,
    "must be only the address, such as https://my-mac.tailnet-name.ts.net, without a path",
  )
  // Only the origin is kept, so links can append their path and the value is safe in an href.
  .transform((url) => new URL(url).origin);

function isWebAddress(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    return new URL(value).hostname !== "";
  } catch {
    return false;
  }
}

/** No path (a single trailing slash is fine), query, fragment or credentials. */
function isBareAddress(value: string): boolean {
  if (!isWebAddress(value)) return true; // reported by isWebAddress
  const url = new URL(value);
  return url.pathname === "/" && !url.search && !url.hash && !url.username && !url.password;
}
const currencyAmounts = z
  .record(
    z.string().regex(/^[A-Z]{3}$/, "currency keys must be ISO codes like EUR"),
    z.number().positive(),
  )
  .refine((r) => Object.keys(r).length > 0, "must list at least one currency");

export const ENGAGEMENT_PREFERENCES = [
  "contract",
  "part-time",
  "full-time",
  "full-time-remote",
  "freelance",
] as const;

/** Job Radar's own default weights for the overall score (recruiter-lens-fit D1). */
export const DEFAULT_SCORE_WEIGHTS = {
  critical: 25,
  skills: 20,
  seniority: 15,
  transferable: 10,
  domain: 10,
  location: 10,
  engagement: 5,
  rate: 5,
};
export type ScoreWeights = typeof DEFAULT_SCORE_WEIGHTS;

const weight = z.number().int().min(0).max(100);
export const scoreWeightsSchema = z
  .object({
    critical: weight.default(DEFAULT_SCORE_WEIGHTS.critical),
    skills: weight.default(DEFAULT_SCORE_WEIGHTS.skills),
    seniority: weight.default(DEFAULT_SCORE_WEIGHTS.seniority),
    transferable: weight.default(DEFAULT_SCORE_WEIGHTS.transferable),
    domain: weight.default(DEFAULT_SCORE_WEIGHTS.domain),
    location: weight.default(DEFAULT_SCORE_WEIGHTS.location),
    engagement: weight.default(DEFAULT_SCORE_WEIGHTS.engagement),
    rate: weight.default(DEFAULT_SCORE_WEIGHTS.rate),
  })
  .refine((w) => Object.values(w).some((v) => v > 0), "at least one weight must be above 0");

const payRange = z
  .object({
    // Whole amounts, so a range can never print as one figure (review of A-0063).
    min: z.number().int("Use a whole amount").positive("Use an amount above 0"),
    max: z.number().int("Use a whole amount").positive("Use an amount above 0"),
    currency: z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code"),
  })
  .refine((r) => r.min < r.max, {
    message: "Give a range: the minimum must be lower than the maximum",
    path: ["max"],
  });
const optionalLine = z.string().trim().max(300).optional();
const weeklyTarget = (d: number) => z.number().int().min(0).max(100).default(d);

export const preferencesSchema = z
  .object({
    owner: z.object({
      name: nonEmpty,
      base_location: nonEmpty,
      timezone: nonEmpty.refine(isTimeZone, "must be an IANA time zone like Europe/Lisbon"),
      // Regions where the owner has the right to work; any region not listed is "no".
      work_authorization: z.array(nonEmpty).min(1),
      // Open to relocating with visa sponsorship (work-eligibility D1): lifts the right-to-work
      // cap for offers that sponsor a visa or support relocation.
      open_to_sponsorship: z.boolean().default(false),
      languages: z.array(nonEmpty).default([]),
    }),
    target_roles: z.array(nonEmpty).min(1, "list at least one target role"),
    skills: z.array(nonEmpty).min(1, "list at least one skill"),
    service_lines: z
      .array(
        z.object({
          id: z.string().regex(/^[a-z0-9-]+$/, "use kebab-case ids"),
          name: nonEmpty,
          evidence: nonEmpty,
        }),
      )
      .min(1),
    leadership_target: z
      .object({
        company_stage: z.array(nonEmpty).default(["pre-seed", "seed", "series-a", "series-b"]),
        max_engineering_team: z.number().int().positive().default(50),
      })
      .default({
        company_stage: ["pre-seed", "seed", "series-a", "series-b"],
        max_engineering_team: 50,
      }),
    engagement: z.object({
      types: z.array(z.enum(ENGAGEMENT_PREFERENCES)).min(1),
      weekly_capacity_hours: z.number().int().min(1).max(80),
      min_project_hours_per_week: z.number().int().min(0).default(0),
    }),
    rates: z.object({
      min_hourly: currencyAmounts,
      min_daily_eur: z.number().positive(),
      target_hourly: currencyAmounts.optional(),
    }),
    location: z.object({
      remote_only: z.boolean().default(true),
      accepted_regions: z.array(nonEmpty).min(1),
      max_overlap_required: z.string().optional(),
      // location-preferred-regions: hybrid offers here pass the remote-only filter.
      hybrid_regions: z.array(nonEmpty).default([]),
      // Offers in these regions (remote or hybrid) get preferred_bonus points on the overall score.
      preferred_regions: z.array(nonEmpty).default([]),
      preferred_bonus: z.number().int().min(0).max(20).default(5),
    }),
    keywords: z.object({
      include: z.array(nonEmpty).min(1, "list at least one include keyword"),
      exclude: z.array(nonEmpty).default([]),
      // Optional gate: when set, the offer title must contain at least one of these.
      title_include: z.array(nonEmpty).default([]),
      // Companies whose offers are never shown or scored (name match, case-insensitive).
      exclude_companies: z.array(nonEmpty).default([]),
    }),
    sources: z.record(z.string(), z.record(z.string(), z.unknown())).default({}),
    scoring: z
      .object({
        thresholds: z
          .object({
            strong: z.number().int().min(1).max(100),
            possible: z.number().int().min(0).max(99),
          })
          .refine((t) => t.possible < t.strong, "possible must be lower than strong")
          .default({ strong: 80, possible: 60 }),
        models: z
          .object({ scoring: nonEmpty, drafting: nonEmpty })
          .default({ scoring: "haiku", drafting: "sonnet" }),
        daily_caps: z
          .object({
            scoring: z.number().int().min(0),
            drafts: z.number().int().min(0),
            research: z.number().int().min(0).max(100).default(10),
          })
          .default({ scoring: 300, drafts: 30, research: 10 }),
        // Points taken from offers located only where the owner has no right to work.
        likely_ineligible_penalty: z.number().int().min(0).max(50).default(20),
        // Below this score "Mark as applied" shows the recruiter view and asks why (apply-with-context D2).
        apply_review_below: z.number().int().min(0).max(100).default(65),
        // How much each sub-score counts in the overall (recruiter-lens-fit D1).
        weights: scoreWeightsSchema.default(DEFAULT_SCORE_WEIGHTS),
      })
      .default({
        thresholds: { strong: 80, possible: 60 },
        models: { scoring: "haiku", drafting: "sonnet" },
        daily_caps: { scoring: 300, drafts: 30, research: 10 },
        likely_ineligible_penalty: 20,
        apply_review_below: 65,
        weights: DEFAULT_SCORE_WEIGHTS,
      }),
    research: z
      .object({
        // Research the company of every offer scored strong (company-research spec).
        auto_strong: z.boolean().default(true),
      })
      .default({ auto_strong: true }),
    notifications: z
      .object({
        quiet_hours: z.object({ start: time, end: time }).default({ start: "22:00", end: "08:00" }),
        digest_time: time.default("08:30"),
        // Telegram reminders to follow up after this many days in "applied" without news.
        follow_up_days: z.array(z.number().int().min(1).max(90)).max(5).default([7]),
        // A first message or follow-up to a person with no reply after this many days raises one
        // reminder; null turns it off (company-people-outreach D4).
        outreach_follow_up_days: z.number().int().min(1).max(60).nullable().default(5),
        // "Open links at": where Telegram and digest links point, such as the tailnet address
        // used from the phone. Unset: the local web address (notifications spec).
        link_base_url: linkBaseUrl.optional(),
      })
      .default({
        quiet_hours: { start: "22:00", end: "08:00" },
        digest_time: "08:30",
        follow_up_days: [7],
        outreach_follow_up_days: 5,
      }),
    // What the owner says to a recruiter about pay, per scenario: always a range, each optional
    // (pay-and-quick-reply D1). Not the scoring minimums in `rates`.
    pay: z
      .object({
        remote_home: payRange.optional(),
        uk: payRange.optional(),
        switzerland: payRange.optional(),
        freelance_day: payRange.optional(),
      })
      .default({}),
    // Facts for the recruiter quick reply; each optional, a missing one stays "[TO FILL: …]".
    reply: z
      .object({
        location: optionalLine,
        hours: optionalLine,
        start: optionalLine,
        phone: optionalLine,
        call_slots: optionalLine,
        linkedin_url: z
          .string()
          .trim()
          .regex(/^https:\/\/([a-z]+\.)?linkedin\.com\//i, "Use an https link on linkedin.com")
          .optional(),
      })
      .default({}),
    // Weekly targets for the plan; 0 hides a row (weekly-plan D3). Defaults from the coaching plan.
    weekly_plan: z
      .object({
        companies: weeklyTarget(15),
        applications: weeklyTarget(10),
        recruiters: weeklyTarget(10),
        decision_makers: weeklyTarget(10),
        peers: weeklyTarget(5),
        follow_ups: weeklyTarget(10),
        posts: weeklyTarget(2),
        comments: weeklyTarget(15),
      })
      .default({
        companies: 15,
        applications: 10,
        recruiters: 10,
        decision_makers: 10,
        peers: 5,
        follow_ups: 10,
        posts: 2,
        comments: 15,
      }),
    // Replies to applications read from the owner's mailboxes (application-emails).
    mail: z
      .object({
        check_minutes: z.number().int().min(5).max(1440).default(15),
      })
      .default({ check_minutes: 15 }),
  })
  .strict();

export type Preferences = z.infer<typeof preferencesSchema>;
export type PreferencesInput = z.input<typeof preferencesSchema>;

export interface Profile {
  preferences: Preferences;
  /** The master CV: complete and authoritative. */
  cv: string;
  /** Named CV variants (cv-variants); empty or absent means a single CV. */
  variants?: readonly CvVariant[];
  /** The owner's stories, career answers and questions (interview-story-bank); empty when absent. */
  interview?: InterviewBank;
  loadedAt: Date;
}

function isTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Turns zod issues into one readable line per field, e.g. `rates.min_hourly.EUR: expected number`. */
export function formatIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length ? issue.path.map(String).join(".") : "(root)";
    let message = issue.message;
    if (issue.code === "invalid_type") {
      message = issue.message.replace(/^Invalid input: /, "");
    } else if (issue.code === "unrecognized_keys") {
      message = `unknown field(s): ${issue.keys.join(", ")}`;
    }
    return `${path}: ${message}`;
  });
}
