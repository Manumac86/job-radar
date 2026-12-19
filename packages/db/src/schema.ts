// Drizzle schema (design D9). Timestamps are UTC epoch milliseconds; money is integer
// minor units plus an ISO currency code; interviews also keep an explicit IANA time zone.
import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// ---------- enums ----------

export const SOURCE_TYPES = [
  "greenhouse",
  "lever",
  "ashby",
  /** Workable public account boards (ats-target-companies D4). */
  "workable",
  "ycombinator",
  "hn_hiring",
  "remoteok",
  "weworkremotely",
  /** Darwin Recruitment public job feed (WordPress Job Manager RSS). */
  "darwin",
  "email_alerts",
  "malt",
  "wellfound",
  "mercor",
  "upwork",
  "linkedin",
  /** SimpleApply: CSV import and the logged-in dashboard reader (simpleapply-source). */
  "simpleapply",
  "mygreenhouse",
  /** Offers the owner added from a link (Offers → Add from link); never polled. */
  "manual",
  "fake",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const SOURCE_STATUSES = [
  "ok",
  "failing",
  "stopped",
  "session_expired",
  "logged_out",
] as const;
export type SourceStatus = (typeof SOURCE_STATUSES)[number];

export const RUN_STATUSES = ["running", "ok", "failed", "partial"] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

export const RUN_TRIGGERS = ["schedule", "manual"] as const;

export const TRIAGE_STATES = ["new", "shortlisted", "dismissed", "filtered", "archived"] as const;
export type TriageState = (typeof TRIAGE_STATES)[number];

export const SCORE_STATUSES = [
  "awaiting_score",
  "scoring",
  "scored",
  "scoring_failed",
  "not_scored",
] as const;
export type ScoreStatus = (typeof SCORE_STATUSES)[number];

export const SCORE_CLASSES = ["strong", "possible", "weak"] as const;
export type ScoreClass = (typeof SCORE_CLASSES)[number];

// work-eligibility D3–D5. Same values as @job-radar/core (checked by a test); kept here so
// drizzle-kit can load this file on its own.
export const ELIGIBILITY_VALUES = [
  "eligible",
  "sponsorship_available",
  "likely_not_eligible",
  "not_eligible",
] as const;
export type EligibilityValue = (typeof ELIGIBILITY_VALUES)[number];
export const MARKET_VALUES = [
  "home",
  "uk",
  "us_canada",
  "rest_of_europe",
  "worldwide",
  "other",
  "unknown",
] as const;
export type MarketValue = (typeof MARKET_VALUES)[number];
export const CAP_REASONS = ["rate", "right_to_work"] as const;

export const ENGAGEMENT_TYPES = [
  "contract",
  "part-time",
  "full-time",
  "freelance",
  "unknown",
] as const;
export type EngagementType = (typeof ENGAGEMENT_TYPES)[number];

export const REMOTE_POLICIES = ["remote", "hybrid", "onsite", "unknown"] as const;
export type RemotePolicy = (typeof REMOTE_POLICIES)[number];

export const COMP_PERIODS = ["hour", "day", "week", "month", "year", "project"] as const;
export type CompPeriod = (typeof COMP_PERIODS)[number];

/** Built-in application stages, in board order. Custom stages live in `custom_stages`. */
export const APPLICATION_STAGES = [
  "applied",
  "screening_call",
  "technical_interview",
  "take_home",
  "fit_interview",
  "final_interview",
  "offer_received",
  "accepted",
  "rejected",
  "declined",
  "withdrawn",
  "no_response",
] as const;
export type BuiltinStage = (typeof APPLICATION_STAGES)[number];
export const CLOSING_STAGES: readonly BuiltinStage[] = [
  "rejected",
  "declined",
  "withdrawn",
  "no_response",
];

export const INTERVIEW_TYPES = [
  "screening",
  "technical",
  "take_home_review",
  "fit",
  "final",
  "other",
] as const;
export type InterviewType = (typeof INTERVIEW_TYPES)[number];

export const NOTIFICATION_KINDS = [
  "strong_match",
  "fresh_offer",
  "interview_reminder",
  "session_expired",
  "source_stopped",
  "llm_cap_reached",
  "no_response",
  "follow_up",
  "interview_prep",
  "learned_preferences",
  "digest",
  "llm_unavailable",
  "email_next_step",
  "email_offer",
  "email_rejection",
  "portal_next_step",
  "portal_offer",
  "portal_rejection",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const TRANSITION_SOURCES = ["manual", "email", "greenhouse"] as const;
export type TransitionSource = (typeof TRANSITION_SOURCES)[number];

/** Target companies (target-companies D1-D3). */
/** Who a person is to the search (company-people-outreach D1). */
export const PERSON_KINDS = ["decision_maker", "recruiter", "peer", "other"] as const;
export type PersonKind = (typeof PERSON_KINDS)[number];
/** Contact log (D3). */
export const CONTACT_CHANNELS = ["linkedin", "email", "phone", "event", "other"] as const;
export const CONTACT_KINDS = ["first_message", "follow_up", "reply"] as const;
/** Outreach draft audiences (D5). */
export const OUTREACH_AUDIENCES = ["decision_maker", "recruiter", "peer", "referral"] as const;
export type OutreachAudience = (typeof OUTREACH_AUDIENCES)[number];

export const TARGET_STATUSES = ["researching", "contacted", "in_process", "parked"] as const;
export type TargetStatus = (typeof TARGET_STATUSES)[number];
export const TARGET_MARKETS = ["remote_home", "uk", "switzerland", "other"] as const;
export type TargetMarket = (typeof TARGET_MARKETS)[number];
export const ATS_KINDS = ["greenhouse", "lever", "ashby", "workable", "other", "unknown"] as const;
export type AtsKind = (typeof ATS_KINDS)[number];
export const HIRING_ROUTES = ["local_entity", "eor", "contractor", "unknown"] as const;
export type HiringRoute = (typeof HIRING_ROUTES)[number];
export const YES_NO = ["yes", "no"] as const;
export const HIRING_FIELDS = [
  "hiringRoute",
  "remoteFromHome",
  "sponsorship",
  "relocation",
] as const;
export type HiringField = (typeof HIRING_FIELDS)[number];

/** Human contact on an application (apply-with-context D3). */
export const CONTACT_TYPES = ["none", "recruiter", "hiring_manager", "referral"] as const;
export type ContactType = (typeof CONTACT_TYPES)[number];
/** Why the owner applied despite the recruiter view (apply-with-context D2). */
export const APPLY_REASONS = ["referral", "contact_inside", "deliberate_bet"] as const;
export type ApplyReason = (typeof APPLY_REASONS)[number];

export const EMAIL_CATEGORIES = [
  "rejection",
  "interview_invitation",
  "take_home",
  "offer",
  "information_request",
  "acknowledgement",
  "other",
] as const;
export type EmailCategory = (typeof EMAIL_CATEGORIES)[number];
export const EMAIL_CONFIDENCES = ["high", "medium", "low"] as const;
export type EmailConfidence = (typeof EMAIL_CONFIDENCES)[number];
export const EMAIL_STATUSES = [
  "queued",
  "auto_applied",
  "suggested",
  "applied",
  "dismissed",
  "undone",
  "timeline_only",
] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];
/** Portal status updates (mygreenhouse-source D4): the same lifecycle as email updates. */
export const PORTAL_UPDATE_STATUSES = [
  "auto_applied",
  "suggested",
  "applied",
  "dismissed",
  "undone",
  "timeline_only",
] as const;
export type PortalUpdateStatus = (typeof PORTAL_UPDATE_STATUSES)[number];
export const PORTAL_CATEGORIES = [
  "acknowledgement",
  "in_review",
  "interview",
  "offer",
  "rejection",
  "closed",
  "unknown",
] as const;
export type PortalCategory = (typeof PORTAL_CATEGORIES)[number];
export const MAIL_ACCOUNT_STATUSES = ["new", "ok", "failed"] as const;

export const TELEGRAM_STATUSES = ["pending", "held", "sent", "skipped", "failed"] as const;
export type TelegramStatus = (typeof TELEGRAM_STATUSES)[number];

export const FEEDBACK_KINDS = ["dismissed", "shortlisted", "applied"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const PREFERENCE_POLARITIES = ["avoid", "prefer"] as const;
export type PreferencePolarity = (typeof PREFERENCE_POLARITIES)[number];
/** "deleted" is a tombstone: hidden, but the learning job is told not to re-create it. */
export const LEARNED_STATUSES = ["active", "disabled", "deleted"] as const;
export type LearnedStatus = (typeof LEARNED_STATUSES)[number];
export const LEARNED_ORIGINS = ["learned", "owner"] as const;
export type LearnedOrigin = (typeof LEARNED_ORIGINS)[number];

export const SUGGESTION_KINDS = ["raise_min_hourly", "raise_min_daily"] as const;
export type SuggestionKind = (typeof SUGGESTION_KINDS)[number];
export const SUGGESTION_STATUSES = ["pending", "accepted", "rejected"] as const;
export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];

export const RESEARCH_STATUSES = ["queued", "running", "done", "partial", "failed"] as const;
export type ResearchStatus = (typeof RESEARCH_STATUSES)[number];
export const RESEARCH_REASONS = ["manual", "shortlist", "strong", "prep"] as const;
export type ResearchReason = (typeof RESEARCH_REASONS)[number];

export const LLM_KINDS = ["scoring", "drafting", "extraction", "research"] as const;
export type LlmKind = (typeof LLM_KINDS)[number];

const now = sql`(cast(unixepoch('subsec') * 1000 as integer))`;
const createdAt = () => integer("created_at", { mode: "timestamp_ms" }).notNull().default(now);
const updatedAt = () => integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now);

// ---------- tables ----------

export const profilesMeta = sqliteTable("profiles_meta", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  loadedAt: integer("loaded_at", { mode: "timestamp_ms" }).notNull(),
  status: text("status", { enum: ["ok", "invalid", "missing"] }).notNull(),
  cvHash: text("cv_hash"),
  preferencesHash: text("preferences_hash"),
  errors: text("errors", { mode: "json" }).$type<string[]>().notNull().default([]),
});

export const sources = sqliteTable("sources", {
  id: text("id").primaryKey(),
  type: text("type", { enum: SOURCE_TYPES }).notNull(),
  name: text("name").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(false),
  intervalMinutes: integer("interval_minutes").notNull().default(360),
  settings: text("settings", { mode: "json" })
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  status: text("status", { enum: SOURCE_STATUSES }).notNull().default("ok"),
  consecutiveFailures: integer("consecutive_failures").notNull().default(0),
  stoppedUntil: integer("stopped_until", { mode: "timestamp_ms" }),
  lastRunAt: integer("last_run_at", { mode: "timestamp_ms" }),
  requiresLogin: integer("requires_login", { mode: "boolean" }).notNull().default(false),
  riskAcknowledgedAt: integer("risk_acknowledged_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const runs = sqliteTable(
  "runs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    trigger: text("trigger", { enum: RUN_TRIGGERS }).notNull(),
    status: text("status", { enum: RUN_STATUSES }).notNull().default("running"),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull().default(now),
    finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
    found: integer("found").notNull().default(0),
    newCount: integer("new_count").notNull().default(0),
    filtered: integer("filtered").notNull().default(0),
    duplicates: integer("duplicates").notNull().default(0),
    error: text("error"),
    log: text("log", { mode: "json" }).$type<string[]>().notNull().default([]),
  },
  (t) => [index("runs_source_started_idx").on(t.sourceId, t.startedAt)],
);

export const companies = sqliteTable(
  "companies",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    normalizedName: text("normalized_name").notNull(),
    website: text("website"),
    meta: text("meta", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    /** A target company has a status (target-companies D1); null means not a target. */
    targetStatus: text("target_status", { enum: TARGET_STATUSES }),
    market: text("market", { enum: TARGET_MARKETS }),
    careersUrl: text("careers_url"),
    ats: text("ats", { enum: ATS_KINDS }),
    atsSlug: text("ats_slug"),
    hqCountry: text("hq_country"),
    hqCity: text("hq_city"),
    sector: text("sector"),
    size: text("size"),
    workMode: text("work_mode"),
    /** The owner's fit, 1 to 5, with the reason (D4). */
    fit: integer("fit"),
    fitReason: text("fit_reason"),
    /** How it hires in the home country; null shows "to confirm" (D2). */
    hiringRoute: text("hiring_route", { enum: HIRING_ROUTES }),
    remoteFromHome: text("remote_from_home", { enum: YES_NO }),
    sponsorship: text("sponsorship", { enum: YES_NO }),
    relocation: text("relocation", { enum: YES_NO }),
    /** Evidence per hiring field: a quote or a link. */
    hiringEvidence: text("hiring_evidence", { mode: "json" })
      .$type<Partial<Record<HiringField, string>>>()
      .notNull()
      .default({}),
    note: text("note"),
    /** Its public ATS board is read when set (ats-target-companies D1). */
    pollBoard: integer("poll_board", { mode: "boolean" }).notNull().default(true),
    boardReadAt: integer("board_read_at", { mode: "timestamp_ms" }),
    boardOpenRoles: integer("board_open_roles"),
    boardError: text("board_error"),
    createdAt: createdAt(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
  },
  (t) => [uniqueIndex("companies_normalized_name_uq").on(t.normalizedName)],
);

/** Other names of a company, kept by a merge, that offers still link through (D5). */
export const companyAliases = sqliteTable("company_aliases", {
  normalizedName: text("normalized_name").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
});

/** Dated history of a target company: status changes, merges, hiring values (D8). */
export const companyEvents = sqliteTable(
  "company_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    message: text("message").notNull(),
    data: text("data", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    at: integer("at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [index("company_events_company_idx").on(t.companyId, t.at)],
);

export const offers = sqliteTable(
  "offers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id),
    externalId: text("external_id").notNull(),
    sourceUrl: text("source_url").notNull(),
    title: text("title").notNull(),
    normalizedTitle: text("normalized_title").notNull(),
    companyId: integer("company_id").references(() => companies.id),
    companyName: text("company_name").notNull(),
    companyWebsite: text("company_website"),
    location: text("location"),
    remotePolicy: text("remote_policy", { enum: REMOTE_POLICIES }).notNull().default("unknown"),
    regions: text("regions", { mode: "json" }).$type<string[]>().notNull().default([]),
    engagementType: text("engagement_type", { enum: ENGAGEMENT_TYPES })
      .notNull()
      .default("unknown"),
    compMin: integer("comp_min"),
    compMax: integer("comp_max"),
    compCurrency: text("comp_currency"),
    compPeriod: text("comp_period", { enum: COMP_PERIODS }),
    rateUnknown: integer("rate_unknown", { mode: "boolean" }).notNull().default(true),
    equityMin: real("equity_min"),
    equityMax: real("equity_max"),
    postedAt: integer("posted_at", { mode: "timestamp_ms" }),
    description: text("description").notNull().default(""),
    skills: text("skills", { mode: "json" }).$type<string[]>().notNull().default([]),
    applyMethod: text("apply_method"),
    applyUrl: text("apply_url"),
    companyMeta: text("company_meta", { mode: "json" })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    raw: text("raw", { mode: "json" }).$type<unknown>(),
    triage: text("triage", { enum: TRIAGE_STATES }).notNull().default("new"),
    triageReason: text("triage_reason"),
    /** The offer this one was merged into as a repost (conversations-and-reposts D4); hidden. */
    mergedInto: integer("merged_into"),
    /** Left out of the offers to review until this time (redesign D5); the state is unchanged. */
    snoozedUntil: integer("snoozed_until", { mode: "timestamp_ms" }),
    scoreStatus: text("score_status", { enum: SCORE_STATUSES }).notNull().default("awaiting_score"),
    scoreError: text("score_error"),
    score: integer("score"),
    scoreClass: text("score_class", { enum: SCORE_CLASSES }),
    // Copied from the latest score, like score and score_class (work-eligibility D5).
    eligibility: text("eligibility", { enum: ELIGIBILITY_VALUES }),
    market: text("market", { enum: MARKET_VALUES }),
    firstSeenAt: integer("first_seen_at", { mode: "timestamp_ms" }).notNull().default(now),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull().default(now),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("offers_source_external_uq").on(t.sourceId, t.externalId),
    index("offers_dedupe_idx").on(t.companyId, t.normalizedTitle),
    index("offers_score_idx").on(t.score),
    index("offers_triage_idx").on(t.triage),
    index("offers_score_status_idx").on(t.scoreStatus),
    index("offers_eligibility_idx").on(t.eligibility),
    index("offers_market_idx").on(t.market),
  ],
);

export const offerLinks = sqliteTable(
  "offer_links",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id),
    externalId: text("external_id").notNull(),
    url: text("url").notNull(),
    seenAt: integer("seen_at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [uniqueIndex("offer_links_source_external_uq").on(t.sourceId, t.externalId)],
);

export const scores = sqliteTable(
  "scores",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    overall: integer("overall").notNull(),
    modelOverall: integer("model_overall").notNull(),
    // location-preferred-regions D3: points added for a preferred region, and which one.
    regionBonus: integer("region_bonus").notNull().default(0),
    preferredRegion: text("preferred_region"),
    skillsFit: integer("skills_fit").notNull(),
    seniorityFit: integer("seniority_fit").notNull(),
    rateFit: integer("rate_fit").notNull(),
    locationFit: integer("location_fit").notNull(),
    engagementFit: integer("engagement_fit").notNull(),
    scoreClass: text("score_class", { enum: SCORE_CLASSES }).notNull(),
    /** One-line summary from version 4 on (cited-generated-text D1); older scores: free text. */
    rationale: text("rationale").notNull(),
    /** Version 4 stores { text, quote }; older scores plain strings (cited-generated-text D3). */
    redFlags: text("red_flags", { mode: "json" }).$type<StoredRedFlag[]>().notNull().default([]),
    /** Up to three reasons with their source and checked quote; null before version 4. */
    reasons: text("reasons", { mode: "json" }).$type<StoredReason[]>(),
    serviceLines: text("service_lines", { mode: "json" }).$type<string[]>().notNull().default([]),
    isLeadership: integer("is_leadership", { mode: "boolean" }).notNull().default(false),
    /** CV variant recommended for this offer (cv-variants D2); null without variants. */
    recommendedCv: text("recommended_cv"),
    cvReason: text("cv_reason"),
    /** Offer requirements the master CV supports but the recommended variant does not show. */
    cvGaps: text("cv_gaps", { mode: "json" }).$type<string[]>(),
    /** Hash of the variants this score saw, to offer a refresh after they change. */
    cvVariantsHash: text("cv_variants_hash"),
    // work-eligibility D5: the scoring version (1 for scores made before it), the status with
    // its evidence and signals, the market, the rule that capped it and the penalty taken.
    scoringVersion: integer("scoring_version").notNull().default(1),
    eligibility: text("eligibility", { enum: ELIGIBILITY_VALUES }),
    eligibilityEvidence: text("eligibility_evidence", { mode: "json" }).$type<string[]>(),
    eligibilitySignals: text("eligibility_signals", { mode: "json" }).$type<
      Record<string, unknown>
    >(),
    market: text("market", { enum: MARKET_VALUES }),
    capReason: text("cap_reason", { enum: CAP_REASONS }),
    eligibilityPenalty: integer("eligibility_penalty").notNull().default(0),
    // recruiter-lens-fit D3: the new sub-scores, the must-haves with their CV evidence, their
    // coverage and the weights used (null for scores made before it).
    transferableFit: integer("transferable_fit"),
    domainFit: integer("domain_fit"),
    criticalRequirements: text("critical_requirements", { mode: "json" }).$type<
      { requirement: string; status: "met" | "partial" | "missing"; evidence: string | null }[]
    >(),
    criticalCoverage: integer("critical_coverage"),
    weights: text("weights", { mode: "json" }).$type<Record<string, number>>(),
    model: text("model").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("scores_offer_idx").on(t.offerId, t.createdAt)],
);

export const drafts = sqliteTable(
  "drafts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    message: text("message").notNull(),
    screeningAnswers: text("screening_answers", { mode: "json" })
      .$type<{ question: string; answer: string }[]>()
      .notNull()
      .default([]),
    suggestedRate: text("suggested_rate", { mode: "json" }).$type<{
      amount: number;
      currency: string;
      period: string;
      reasoning: string;
    } | null>(),
    verifyBeforeSending: text("verify_before_sending", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    /** Claims about the owner with the CV line behind each; null before cited-generated-text. */
    claims: text("claims", { mode: "json" }).$type<StoredClaim[]>(),
    /** Company profile facts the draft mentions, each with its source (company-research). */
    companyFactsUsed: text("company_facts_used", { mode: "json" })
      .$type<{ fact: string; source: string }[]>()
      .notNull()
      .default([]),
    instruction: text("instruction"),
    /** CV variant the draft was written for (cv-variants D4), with its name at the time. */
    cvVariant: text("cv_variant"),
    cvVariantName: text("cv_variant_name"),
    model: text("model").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("drafts_offer_version_uq").on(t.offerId, t.version)],
);

export const customStages = sqliteTable("custom_stages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  key: text("key").notNull().unique(),
  label: text("label").notNull(),
  position: integer("position").notNull(),
  isClosing: integer("is_closing", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
});

/** A score reason as stored (cited-generated-text D1). */
export interface StoredReason {
  text: string;
  source: "offer" | "cv";
  quote: string | null;
}
/** A red flag as stored: a plain string before version 4. */
export type StoredRedFlag = string | { text: string; quote: string | null };
/** A draft claim about the owner with the CV line behind it (cited-generated-text D4). */
export interface StoredClaim {
  claim: string;
  cv_line: string | null;
}

export const applications = sqliteTable(
  "applications",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    /** A built-in stage or the key of a custom stage. */
    stage: text("stage").notNull().default("applied"),
    sentDraftId: integer("sent_draft_id").references(() => drafts.id),
    appliedAt: integer("applied_at", { mode: "timestamp_ms" }).notNull().default(now),
    lastActivityAt: integer("last_activity_at", { mode: "timestamp_ms" }).notNull().default(now),
    firstResponseAt: integer("first_response_at", { mode: "timestamp_ms" }),
    closedAt: integer("closed_at", { mode: "timestamp_ms" }),
    noResponseSuggestedAt: integer("no_response_suggested_at", { mode: "timestamp_ms" }),
    /** CV sent: a variant id or "master" (cv-variants D5); null means unknown. */
    cvVariant: text("cv_variant"),
    /** The variant's name when sent, so deleted variants still read well. */
    cvVariantName: text("cv_variant_name"),
    /** Human contact made for this application (apply-with-context D3); null means not recorded. */
    contactType: text("contact_type", { enum: CONTACT_TYPES }),
    /** Why the owner applied despite the recruiter view (D2); null when not asked. */
    applyReason: text("apply_reason", { enum: APPLY_REASONS }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("applications_offer_uq").on(t.offerId),
    index("applications_stage_idx").on(t.stage),
  ],
);

export const stageTransitions = sqliteTable(
  "stage_transitions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    fromStage: text("from_stage"),
    toStage: text("to_stage").notNull(),
    note: text("note"),
    /** "manual" or "email" (application-emails D5). */
    source: text("source", { enum: TRANSITION_SOURCES }).notNull().default("manual"),
    /** The application email that made this change, when source is "email". */
    emailId: integer("email_id"),
    /** The portal application row that made this change, when source is "greenhouse". */
    portalApplicationId: integer("portal_application_id"),
    at: integer("at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [index("stage_transitions_app_idx").on(t.applicationId, t.at)],
);

/** AI interview preparation plans, one or more per application stage (latest wins). */
export const interviewPreps = sqliteTable(
  "interview_preps",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    stage: text("stage").notNull(),
    plan: text("plan", { mode: "json" }).$type<InterviewPlanData>().notNull(),
    model: text("model").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("interview_preps_app_idx").on(t.applicationId, t.createdAt)],
);

/** Mirror of core InterviewPlan (the db package does not depend on core). */
export interface InterviewPlanData {
  focus: string;
  likely_questions: { question: string; why_they_ask: string; answer_outline: string[] }[];
  strengths_to_highlight: { point: string; cv_evidence: string }[];
  gaps_to_prepare: { gap: string; how_to_prepare: string }[];
  questions_to_ask: string[];
  checklist: string[];
  verify: string[];
  company_context?: CompanyContextData | { unavailable: string };
}

export interface CompanyContextData {
  researchedAt: string;
  website: string | null;
  product: { text: string; source: string } | null;
  stage: { text: string; source: string } | null;
  news: { date: string; headline: string; source: string }[];
  red_flags: { text: string; source: string }[];
}

export const interviews = sqliteTable(
  "interviews",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    type: text("type", { enum: INTERVIEW_TYPES }).notNull(),
    scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }).notNull(),
    timeZone: text("time_zone").notNull(),
    durationMinutes: integer("duration_minutes"),
    interviewers: text("interviewers", { mode: "json" }).$type<string[]>().notNull().default([]),
    link: text("link"),
    prepNotes: text("prep_notes"),
    outcome: text("outcome"),
    reminderSentAt: integer("reminder_sent_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("interviews_scheduled_idx").on(t.scheduledAt)],
);

export const nextSteps = sqliteTable(
  "next_steps",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    dueAt: integer("due_at", { mode: "timestamp_ms" }),
    doneAt: integer("done_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("next_steps_app_uq").on(t.applicationId)],
);

export const engagements = sqliteTable("engagements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  applicationId: integer("application_id")
    .notNull()
    .unique()
    .references(() => applications.id, { onDelete: "cascade" }),
  rateMinor: integer("rate_minor").notNull(),
  currency: text("currency").notNull(),
  ratePeriod: text("rate_period", { enum: COMP_PERIODS }).notNull(),
  weeklyHours: integer("weekly_hours").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  clientContact: text("client_contact"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const timelineEvents = sqliteTable(
  "timeline_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    offerId: integer("offer_id").references(() => offers.id, { onDelete: "cascade" }),
    applicationId: integer("application_id").references(() => applications.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
    message: text("message").notNull(),
    data: text("data", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    at: integer("at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [
    index("timeline_offer_idx").on(t.offerId, t.at),
    index("timeline_application_idx").on(t.applicationId, t.at),
  ],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind", { enum: NOTIFICATION_KINDS }).notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    offerId: integer("offer_id").references(() => offers.id, { onDelete: "set null" }),
    applicationId: integer("application_id").references(() => applications.id, {
      onDelete: "set null",
    }),
    /** Guarantees "once per offer / once per interview" delivery. */
    dedupeKey: text("dedupe_key").unique(),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    telegramStatus: text("telegram_status", { enum: TELEGRAM_STATUSES })
      .notNull()
      .default("pending"),
    telegramSentAt: integer("telegram_sent_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_created_idx").on(t.createdAt)],
);

export const llmUsage = sqliteTable(
  "llm_usage",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Calendar day in the app time zone, YYYY-MM-DD. */
    day: text("day").notNull(),
    kind: text("kind", { enum: LLM_KINDS }).notNull(),
    model: text("model").notNull(),
    ok: integer("ok", { mode: "boolean" }).notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    durationMs: integer("duration_ms"),
    at: integer("at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [index("llm_usage_day_kind_idx").on(t.day, t.kind)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

/** Every triage decision with its structured reasons (offer-feedback spec). */
export const offerFeedback = sqliteTable(
  "offer_feedback",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: FEEDBACK_KINDS }).notNull(),
    reasons: text("reasons", { mode: "json" }).$type<string[]>().notNull().default([]),
    note: text("note"),
    learnable: integer("learnable", { mode: "boolean" }).notNull().default(true),
    withdrawnAt: integer("withdrawn_at", { mode: "timestamp_ms" }),
    learnedAt: integer("learned_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("offer_feedback_offer_idx").on(t.offerId),
    index("offer_feedback_pending_idx").on(t.learnedAt, t.kind),
  ],
);

/** Plain-language preferences learned from feedback or written by the owner. */
export const learnedPreferences = sqliteTable("learned_preferences", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  polarity: text("polarity", { enum: PREFERENCE_POLARITIES }).notNull(),
  status: text("status", { enum: LEARNED_STATUSES }).notNull().default("active"),
  origin: text("origin", { enum: LEARNED_ORIGINS }).notNull().default("learned"),
  /** Offer ids that support it. */
  evidence: text("evidence", { mode: "json" }).$type<number[]>().notNull().default([]),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Changes to hard preferences proposed from feedback; applied only when accepted. */
export const preferenceSuggestions = sqliteTable(
  "preference_suggestions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind", { enum: SUGGESTION_KINDS }).notNull(),
    currency: text("currency").notNull(),
    /** Major units (e.g. 65 = 65 EUR). */
    value: integer("value").notNull(),
    status: text("status", { enum: SUGGESTION_STATUSES }).notNull().default("pending"),
    evidence: text("evidence", { mode: "json" }).$type<number[]>().notNull().default([]),
    decidedAt: integer("decided_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("preference_suggestions_uq").on(t.kind, t.currency, t.value)],
);

/** Company research runs and their profiles (company-research spec). */
export const companyResearch = sqliteTable(
  "company_research",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    /** The offer that triggered it; its links are hints for finding the company. */
    offerId: integer("offer_id").references(() => offers.id, { onDelete: "set null" }),
    reason: text("reason", { enum: RESEARCH_REASONS }).notNull(),
    status: text("status", { enum: RESEARCH_STATUSES }).notNull().default("queued"),
    /** Grounded company profile (core `CompanyProfile`). */
    profile: text("profile", { mode: "json" }).$type<Record<string, unknown>>(),
    readUrls: text("read_urls", { mode: "json" }).$type<string[]>().notNull().default([]),
    /** Pages read, facts dropped, whether web search was unavailable. */
    meta: text("meta", { mode: "json" }).$type<Record<string, unknown>>().notNull().default({}),
    error: text("error"),
    model: text("model"),
    /** Queued research waits until then (daily cap reached). */
    notBefore: integer("not_before", { mode: "timestamp_ms" }),
    startedAt: integer("started_at", { mode: "timestamp_ms" }),
    finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [index("company_research_company_idx").on(t.companyId, t.status)],
);

/** Owner's IMAP mailboxes read for replies (application-emails D1). Passwords live in secrets/. */
export const mailAccounts = sqliteTable("mail_accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  label: text("label").notNull(),
  address: text("address").notNull(),
  host: text("host").notNull(),
  port: integer("port").notNull().default(993),
  folders: text("folders", { mode: "json" }).$type<string[]>().notNull().default(["INBOX"]),
  /** Job alerts (job-alert-mailboxes D1): read alert folders, and optionally known senders in INBOX. */
  jobAlerts: integer("job_alerts", { mode: "boolean" }).notNull().default(false),
  alertFolders: text("alert_folders", { mode: "json" }).$type<string[]>().notNull().default([]),
  alertsInInbox: integer("alerts_in_inbox", { mode: "boolean" }).notNull().default(false),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  status: text("status", { enum: MAIL_ACCOUNT_STATUSES }).notNull().default("new"),
  lastError: text("last_error"),
  lastCheckedAt: integer("last_checked_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const MAIL_CURSOR_PURPOSES = ["replies", "alerts"] as const;
export type MailCursorPurpose = (typeof MAIL_CURSOR_PURPOSES)[number];

/** Where reading stopped in each folder (IMAP UIDVALIDITY + last UID), per reader. */
export const mailCursors = sqliteTable(
  "mail_cursors",
  {
    accountId: integer("account_id")
      .notNull()
      .references(() => mailAccounts.id, { onDelete: "cascade" }),
    folder: text("folder").notNull(),
    /** Replies and job alerts read the same folders on different schedules. */
    purpose: text("purpose", { enum: MAIL_CURSOR_PURPOSES }).notNull().default("replies"),
    uidValidity: text("uid_validity").notNull(),
    lastUid: integer("last_uid").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("mail_cursors_uq").on(t.accountId, t.folder, t.purpose)],
);

/** What an automatic update changed, so Undo can revert it (application-emails D6). */
export interface EmailUndo {
  previousStage: string;
  targetStage: string | null;
  transitionId: number | null;
  previousNextStep: { description: string; dueAt: number | null; doneAt: number | null } | null;
  nextStepId: number | null;
  nextStep: { description: string; dueAt: number | null } | null;
  interviewId: number | null;
  interviewScheduledAt: number | null;
  previousFirstResponseAt: number | null;
}

/** Replies matched to applications (application-emails D6). Only these fields are kept. */
export const applicationEmails = sqliteTable(
  "application_emails",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    accountId: integer("account_id").references(() => mailAccounts.id, { onDelete: "set null" }),
    messageId: text("message_id").notNull(),
    folder: text("folder").notNull(),
    uid: integer("uid"),
    receivedAt: integer("received_at", { mode: "timestamp_ms" }).notNull(),
    fromName: text("from_name"),
    fromAddress: text("from_address").notNull(),
    subject: text("subject").notNull().default(""),
    excerpt: text("excerpt").notNull().default(""),
    /** Candidate application ids from the prefilter. */
    candidates: text("candidates", { mode: "json" }).$type<number[]>().notNull().default([]),
    applicationId: integer("application_id").references(() => applications.id, {
      onDelete: "set null",
    }),
    category: text("category", { enum: EMAIL_CATEGORIES }),
    confidence: text("confidence", { enum: EMAIL_CONFIDENCES }),
    summary: text("summary"),
    /** Validated model result (next step, interview, target stage). */
    result: text("result", { mode: "json" }).$type<Record<string, unknown>>(),
    status: text("status", { enum: EMAIL_STATUSES }).notNull().default("queued"),
    undo: text("undo", { mode: "json" }).$type<EmailUndo>(),
    /** Body kept only while queued for classification; cleared once classified. */
    pendingBody: text("pending_body"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("application_emails_message_uq").on(t.messageId),
    index("application_emails_app_idx").on(t.applicationId, t.receivedAt),
    index("application_emails_status_idx").on(t.status),
  ],
);

/**
 * Applications read from a candidate portal (mygreenhouse-source D4): one row per portal
 * application, updated only when its status changes. Holds the latest update and its Undo.
 */
export const portalApplications = sqliteTable(
  "portal_applications",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    source: text("source").notNull(),
    /** The portal's application id. */
    portalId: text("portal_id").notNull(),
    /** `<board>:<jobId>` when the portal links a public job. */
    jobKey: text("job_key"),
    company: text("company").notNull(),
    title: text("title").notNull(),
    url: text("url"),
    applicationId: integer("application_id").references(() => applications.id, {
      onDelete: "set null",
    }),
    lastStatus: text("last_status").notNull(),
    statusSeenAt: integer("status_seen_at", { mode: "timestamp_ms" }).notNull(),
    category: text("category", { enum: PORTAL_CATEGORIES }).notNull(),
    /** Candidate application ids when matching was not sure. */
    candidates: text("candidates", { mode: "json" }).$type<number[]>().notNull().default([]),
    status: text("status", { enum: PORTAL_UPDATE_STATUSES }).notNull(),
    /** The suggested or applied target stage, and why it was not applied automatically. */
    pending: text("pending", { mode: "json" }).$type<{
      targetStage: string | null;
      reasons: string[];
    }>(),
    undo: text("undo", { mode: "json" }).$type<EmailUndo>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("portal_applications_uq").on(t.source, t.portalId),
    index("portal_applications_app_idx").on(t.applicationId),
    index("portal_applications_status_idx").on(t.status),
  ],
);

/** People behind offers (contacts spec; people-directory D1). */
export const people = sqliteTable(
  "people",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Where the person works; optional (people-directory D1). */
    companyId: integer("company_id").references(() => companies.id),
    name: text("name").notNull(),
    role: text("role"),
    linkedinUrl: text("linkedin_url"),
    email: text("email"),
    phone: text("phone"),
    other: text("other"),
    note: text("note"),
    /** Who they are to the search; suggested from the role, confirmed by the owner (D1). */
    kind: text("kind", { enum: PERSON_KINDS }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("people_company_idx").on(t.companyId)],
);

export const offerPeople = sqliteTable(
  "offer_people",
  {
    offerId: integer("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    personId: integer("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("offer_people_uq").on(t.offerId, t.personId),
    index("offer_people_person_idx").on(t.personId),
  ],
);

/** Contacts the owner made or received, logged by hand (company-people-outreach D3). */
export const contactLog = sqliteTable(
  "contact_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    personId: integer("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    companyId: integer("company_id").references(() => companies.id, { onDelete: "set null" }),
    offerId: integer("offer_id").references(() => offers.id, { onDelete: "set null" }),
    /** The day it happened, YYYY-MM-DD in the owner's time zone. */
    occurredOn: text("occurred_on").notNull(),
    channel: text("channel", { enum: CONTACT_CHANNELS }).notNull(),
    kind: text("kind", { enum: CONTACT_KINDS }).notNull(),
    note: text("note"),
    /** When the outreach follow-up reminder for this entry was sent (D4). */
    remindedAt: integer("reminded_at", { mode: "timestamp_ms" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("contact_log_person_idx").on(t.personId),
    index("contact_log_company_idx").on(t.companyId),
    index("contact_log_day_idx").on(t.occurredOn),
  ],
);

/** Outreach drafts, with or without an offer (company-people-outreach D5). */
export const outreachDrafts = sqliteTable(
  "outreach_drafts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    companyId: integer("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    offerId: integer("offer_id").references(() => offers.id, { onDelete: "set null" }),
    audience: text("audience", { enum: OUTREACH_AUDIENCES }).notNull(),
    version: integer("version").notNull(),
    connectionNote: text("connection_note").notNull(),
    message: text("message").notNull(),
    /** Figures to check and lengths that were cut (D7). */
    verify: text("verify", { mode: "json" }).$type<string[]>().notNull().default([]),
    shortened: integer("shortened", { mode: "boolean" }).notNull().default(false),
    instruction: text("instruction"),
    model: text("model"),
    createdAt: createdAt(),
  },
  (t) => [index("outreach_drafts_company_idx").on(t.companyId, t.offerId, t.audience)],
);

/** Posts and comments the owner counts by hand, per week (weekly-plan). */
export const weeklyManualCounts = sqliteTable("weekly_manual_counts", {
  /** The week's Monday, YYYY-MM-DD. */
  weekStart: text("week_start").primaryKey(),
  posts: integer("posts").notNull().default(0),
  comments: integer("comments").notNull().default(0),
  updatedAt: updatedAt(),
});

/** The stories suggested for an offer, one row per offer (interview-story-bank D3). */
export const storySuggestions = sqliteTable("story_suggestions", {
  offerId: integer("offer_id")
    .primaryKey()
    .references(() => offers.id, { onDelete: "cascade" }),
  items: text("items", { mode: "json" })
    .$type<{ story_id: string; requirement: string; cv_line: string | null }[]>()
    .notNull(),
  /** The story bank's hash when made: a different hash makes them out of date. */
  bankHash: text("bank_hash").notNull(),
  /** The offer's latest score when made; a newer score makes them out of date. */
  scoreId: integer("score_id"),
  model: text("model"),
  createdAt: createdAt(),
});

/**
 * The last check of each CV (cv-checks D4): one row per document, "master" or a variant id.
 * `inputHash` covers the checked CV, the master CV and the stories; a different current hash
 * marks the result "Out of date".
 */
export const cvChecks = sqliteTable("cv_checks", {
  documentId: text("document_id").primaryKey(),
  inputHash: text("input_hash").notNull(),
  result: text("result", { mode: "json" }).$type<CvCheckStored>().notNull(),
  checkedAt: createdAt(),
});

/** The stored result; the same shape as @job-radar/core's CvCheckResult. */
export interface CvCheckStored {
  bullets: { text: string; question: string | null }[];
  contradictions: {
    field: "title" | "dates" | "stack" | "language";
    quote: string;
    otherQuote: string;
    source: string;
    note: string;
  }[];
  storyBankEmpty: boolean;
  skipped: "budget" | null;
  model: string | null;
}

export const CONVERSATION_KINDS = [
  "recruiter_call",
  "hiring_manager",
  "technical",
  "other",
] as const;
export type ConversationKind = (typeof CONVERSATION_KINDS)[number];

/** A conversation with a human, linked to one or more applications (conversations-and-reposts D1). */
export const conversations = sqliteTable(
  "conversations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** YYYY-MM-DD in the owner's time zone. */
    occurredOn: text("occurred_on").notNull(),
    kind: text("kind", { enum: CONVERSATION_KINDS }).notNull(),
    personId: integer("person_id").references(() => people.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("conversations_day_idx").on(t.occurredOn)],
);

export const conversationApplications = sqliteTable(
  "conversation_applications",
  {
    conversationId: integer("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    applicationId: integer("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
  },
  (t) => [
    uniqueIndex("conversation_applications_uq").on(t.conversationId, t.applicationId),
    index("conversation_applications_app_idx").on(t.applicationId),
  ],
);

/** The owner's decisions on suggested reposts: "not the same" or "merged" (D4). */
export const repostDecisions = sqliteTable(
  "repost_decisions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** The lower offer id of the pair. */
    offerA: integer("offer_a").notNull(),
    offerB: integer("offer_b").notNull(),
    decision: text("decision", { enum: ["not_same", "merged"] }).notNull(),
    at: integer("at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [uniqueIndex("repost_decisions_pair_uq").on(t.offerA, t.offerB)],
);
