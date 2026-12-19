import { appTimeZone, dayIn, ELIGIBILITY_LABELS, marketLabel } from "@job-radar/core";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import type { Db } from "../client";
import {
  CLOSING_STAGES,
  ELIGIBILITY_VALUES,
  MARKET_VALUES,
  applications,
  customStages,
  offers,
  scores,
  stageTransitions,
} from "../schema";
import { APPLY_REASON_LABELS, CONTACT_LABELS } from "./applications";
import { listOffers } from "./offers";
import { activeEngagements, interviewsBetween, nextStepsDueBetween } from "./pipeline";

/** Funnel order: an application "reached" a stage if it moved to it or to any later one. */
export const FUNNEL_STAGES = [
  "applied",
  "screening_call",
  "technical_interview",
  "take_home",
  "fit_interview",
  "final_interview",
  "offer_received",
  "accepted",
] as const;

const DAY = 86_400_000;

function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] ?? null) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
}

export interface DashboardMetrics {
  periodDays: number;
  totals: {
    offers: number;
    strong: number;
    possible: number;
    weak: number;
    unscored: number;
    shortlisted: number;
    applied: number;
  };
  ingestedPerDay: { day: string; sourceId: string; count: number }[];
  funnel: { sourceId: string; total: number; reached: Record<string, number> }[];
  funnelAll: Record<string, number>;
  responses: {
    sourceId: string;
    applications: number;
    responded: number;
    rate: number;
    medianDaysToFirstResponse: number | null;
  }[];
  engagements: {
    company: string;
    title: string;
    weeklyHours: number;
    rateMinor: number;
    currency: string;
    ratePeriod: string;
  }[];
  committedHours: number;
  upcomingInterviews: {
    at: Date;
    timeZone: string;
    type: string;
    company: string;
    offerId: number;
  }[];
  dueNextSteps: { dueAt: Date | null; description: string; company: string; offerId: number }[];
}

/** Dashboard metrics for the last `days` days (job-dashboard spec). */
export function dashboardMetrics(db: Db, opts: { days: number; now?: Date }): DashboardMetrics {
  const now = opts.now ?? new Date();
  const since = new Date(now.getTime() - opts.days * DAY);

  const classRows = db
    .select({ cls: offers.scoreClass, n: sql<number>`count(*)` })
    .from(offers)
    .where(and(gte(offers.firstSeenAt, since), isNull(offers.mergedInto)))
    .groupBy(offers.scoreClass)
    .all();
  const byClass = (c: string | null) => classRows.find((r) => r.cls === c)?.n ?? 0;
  const shortlisted =
    db
      .select({ n: sql<number>`count(*)` })
      .from(offers)
      .where(
        and(
          eq(offers.triage, "shortlisted"),
          gte(offers.firstSeenAt, since),
          isNull(offers.mergedInto),
        ),
      )
      .get()?.n ?? 0;

  const ingestedPerDay = db
    .select({
      day: sql<string>`strftime('%Y-%m-%d', ${offers.firstSeenAt} / 1000, 'unixepoch')`,
      sourceId: offers.sourceId,
      count: sql<number>`count(*)`,
    })
    .from(offers)
    .where(and(gte(offers.firstSeenAt, since), isNull(offers.mergedInto)))
    .groupBy(sql`1`, offers.sourceId)
    .orderBy(sql`1`)
    .all();

  // Funnel and responses: only applications created in the window, per source.
  const apps = db
    .select({
      id: applications.id,
      sourceId: offers.sourceId,
      appliedAt: applications.appliedAt,
      firstResponseAt: applications.firstResponseAt,
    })
    .from(applications)
    .innerJoin(offers, eq(offers.id, applications.offerId))
    .where(gte(applications.appliedAt, since))
    .all();
  const transitions = apps.length
    ? db
        .select({
          applicationId: stageTransitions.applicationId,
          toStage: stageTransitions.toStage,
        })
        .from(stageTransitions)
        .where(gte(stageTransitions.at, since))
        .all()
    : [];
  const furthest = new Map<number, number>();
  for (const t of transitions) {
    const idx = FUNNEL_STAGES.indexOf(t.toStage as (typeof FUNNEL_STAGES)[number]);
    if (idx >= 0) furthest.set(t.applicationId, Math.max(furthest.get(t.applicationId) ?? 0, idx));
  }
  const bySource = new Map<string, typeof apps>();
  for (const a of apps) bySource.set(a.sourceId, [...(bySource.get(a.sourceId) ?? []), a]);
  const reachedCounts = (list: typeof apps) =>
    Object.fromEntries(
      FUNNEL_STAGES.map((s, i) => [s, list.filter((a) => (furthest.get(a.id) ?? 0) >= i).length]),
    );
  const funnel = [...bySource.entries()].map(([sourceId, list]) => ({
    sourceId,
    total: list.length,
    reached: reachedCounts(list),
  }));
  const responses = [...bySource.entries()].map(([sourceId, list]) => {
    const responded = list.filter((a) => a.firstResponseAt);
    return {
      sourceId,
      applications: list.length,
      responded: responded.length,
      rate: list.length ? responded.length / list.length : 0,
      medianDaysToFirstResponse: median(
        responded.map((a) => ((a.firstResponseAt as Date).getTime() - a.appliedAt.getTime()) / DAY),
      ),
    };
  });

  const engagements = activeEngagements(db).map((r) => ({
    company: r.offer.companyName,
    title: r.offer.title,
    weeklyHours: r.engagement.weeklyHours,
    rateMinor: r.engagement.rateMinor,
    currency: r.engagement.currency,
    ratePeriod: r.engagement.ratePeriod,
  }));
  const weekAhead = new Date(now.getTime() + 7 * DAY);

  return {
    periodDays: opts.days,
    totals: {
      offers: classRows.reduce((s, r) => s + r.n, 0),
      strong: byClass("strong"),
      possible: byClass("possible"),
      weak: byClass("weak"),
      unscored: byClass(null),
      shortlisted,
      applied: apps.length,
    },
    ingestedPerDay,
    funnel,
    funnelAll: reachedCounts(apps),
    responses,
    engagements,
    committedHours: engagements.reduce((s, e) => s + e.weeklyHours, 0),
    upcomingInterviews: interviewsBetween(db, now, weekAhead).map((r) => ({
      at: r.interview.scheduledAt,
      timeZone: r.interview.timeZone,
      type: r.interview.type,
      company: r.offer.companyName,
      offerId: r.offer.id,
    })),
    dueNextSteps: nextStepsDueBetween(db, new Date(0), weekAhead).map((r) => ({
      dueAt: r.step.dueAt,
      description: r.step.description,
      company: r.offer.companyName,
      offerId: r.offer.id,
    })),
  };
}

export function hasAnyOffers(db: Db): boolean {
  return Boolean(db.select({ id: offers.id }).from(offers).limit(1).get());
}

// ---------- response patterns ----------

export interface PatternRow {
  value: string;
  applications: number;
  responded: number;
  interviewed: number;
  rate: number;
}

export interface ResponsePatterns {
  total: number;
  responded: number;
  /** `note` explains a fallback, e.g. how many applications used the first-seen date. */
  dimensions: { key: string; label: string; rows: PatternRow[]; note?: string }[];
}

/** Stages that mean "got to an interview" (anything past applied except closing ones). */
const INTERVIEW_REACHED = new Set<string>(FUNNEL_STAGES.slice(1));

function scoreBand(score: number | null): string {
  if (score === null) return "Unscored";
  if (score >= 90) return "90+";
  if (score >= 80) return "80–89";
  if (score >= 70) return "70–79";
  return "Below 70";
}

function applySpeed(postedAt: Date | null, appliedAt: Date): string {
  if (!postedAt) return "Posting date unknown";
  const days = (appliedAt.getTime() - postedAt.getTime()) / DAY;
  if (days <= 2) return "Within 2 days";
  if (days <= 7) return "3–7 days";
  return "After a week";
}

/**
 * Which applications get answers (application-pipeline spec, "Response patterns"): response
 * and interview rates by source, engagement type, score band, application speed, draft use
 * and CV sent.
 * Uses every application, or only those created since `since`.
 */
/**
 * "All met", "Some partly met", "One missing", "Two or more missing", "No must-haves stated"
 * or "Unknown".
 */
export function coverageGroup(json: string | null): string {
  if (!json) return "Unknown";
  let items: { status?: string }[];
  try {
    items = JSON.parse(json) as { status?: string }[];
  } catch {
    return "Unknown";
  }
  if (!Array.isArray(items)) return "Unknown";
  if (!items.length) return "No must-haves stated";
  const missing = items.filter((i) => i.status === "missing").length;
  if (missing >= 2) return "Two or more missing";
  if (missing === 1) return "One missing";
  if (items.some((i) => i.status === "partial")) return "Some partly met";
  return "All met";
}

export function responsePatterns(
  db: Db,
  opts: { since?: Date; homeCountry?: string | null } = {},
): ResponsePatterns {
  const apps = db
    .select({
      id: applications.id,
      appliedAt: applications.appliedAt,
      firstResponseAt: applications.firstResponseAt,
      sentDraftId: applications.sentDraftId,
      cvVariantName: applications.cvVariantName,
      contactType: applications.contactType,
      applyReason: applications.applyReason,
      sourceId: offers.sourceId,
      engagementType: offers.engagementType,
      score: offers.score,
      market: offers.market,
      eligibility: offers.eligibility,
      criticalRequirements: sql<
        string | null
      >`(select s.critical_requirements from scores s where s.offer_id = ${offers.id} order by s.created_at desc, s.id desc limit 1)`,
      postedAt: offers.postedAt,
      firstSeenAt: offers.firstSeenAt,
    })
    .from(applications)
    .innerJoin(offers, eq(offers.id, applications.offerId))
    .where(opts.since ? gte(applications.appliedAt, opts.since) : undefined)
    .all();
  const interviewed = new Set(
    db
      .select({ id: stageTransitions.applicationId, to: stageTransitions.toStage })
      .from(stageTransitions)
      .all()
      .filter((t) => INTERVIEW_REACHED.has(t.to))
      .map((t) => t.id),
  );
  const dims: { key: string; label: string; of: (a: (typeof apps)[number]) => string }[] = [
    { key: "source", label: "Source", of: (a) => a.sourceId },
    { key: "engagement", label: "Engagement", of: (a) => a.engagementType },
    { key: "score", label: "Score", of: (a) => scoreBand(a.score) },
    {
      key: "speed",
      label: "Applied after posting",
      of: (a) => applySpeed(a.postedAt ?? a.firstSeenAt, a.appliedAt),
    },
    {
      key: "draft",
      label: "Draft",
      of: (a) => (a.sentDraftId ? "Sent a Job Radar draft" : "Own message"),
    },
    { key: "cv", label: "CV sent", of: (a) => a.cvVariantName ?? "Unknown" },
    // work-eligibility: from the latest score of each offer; not checked yet is "Unknown".
    {
      key: "market",
      label: "Market",
      of: (a) => marketLabel(a.market ?? "unknown", opts.homeCountry),
    },
    {
      key: "eligibility",
      label: "Eligibility",
      of: (a) => (a.eligibility ? ELIGIBILITY_LABELS[a.eligibility] : "Unknown"),
    },
    // apply-with-context D5: the contact made and the reason given when the fit was low.
    {
      key: "contact",
      label: "Contact",
      of: (a) => (a.contactType ? CONTACT_LABELS[a.contactType] : "Unknown"),
    },
    {
      key: "reason",
      label: "Reason for applying",
      of: (a) => (a.applyReason ? APPLY_REASON_LABELS[a.applyReason] : "Not asked"),
    },
    // recruiter-lens-fit: must-have coverage of the latest score; older scores are "Unknown".
    {
      key: "critical",
      label: "Critical requirements",
      of: (a) => coverageGroup(a.criticalRequirements),
    },
  ];
  return {
    total: apps.length,
    responded: apps.filter((a) => a.firstResponseAt).length,
    dimensions: dims.map((d) => {
      const groups = new Map<string, typeof apps>();
      for (const a of apps) groups.set(d.of(a), [...(groups.get(d.of(a)) ?? []), a]);
      const rows = [...groups.entries()].map(([value, list]) => {
        const responded = list.filter((a) => a.firstResponseAt).length;
        return {
          value,
          applications: list.length,
          responded,
          interviewed: list.filter((a) => interviewed.has(a.id)).length,
          rate: responded / list.length,
        };
      });
      rows.sort((a, b) => b.rate - a.rate || b.applications - a.applications);
      // fresh-offer-alert D5: say how many were timed from first seen (no posted date).
      const fallback = d.key === "speed" ? apps.filter((a) => !a.postedAt).length : 0;
      return {
        key: d.key,
        label: d.label,
        rows,
        ...(fallback
          ? { note: `${fallback} of ${apps.length} by first-seen date (posting date unknown)` }
          : {}),
      };
    }),
  };
}

export interface SkyOffer {
  id: number;
  title: string;
  companyName: string;
  score: number;
  scoreClass: "strong" | "possible" | "weak";
  shortlisted: boolean;
  firstSeenAt: Date;
}

/**
 * Open, scored offers first seen in the period (the dashboard's star field): new or shortlisted,
 * with no application. Newest first, capped so the chart stays legible.
 */
export function skyOffers(db: Db, opts: { days: number; now?: Date; limit?: number }): SkyOffer[] {
  const since = new Date((opts.now ?? new Date()).getTime() - opts.days * 86_400_000);
  const rows = db
    .select({
      id: offers.id,
      title: offers.title,
      companyName: offers.companyName,
      score: offers.score,
      scoreClass: offers.scoreClass,
      triage: offers.triage,
      firstSeenAt: offers.firstSeenAt,
    })
    .from(offers)
    .leftJoin(applications, eq(applications.offerId, offers.id))
    .where(
      and(
        gte(offers.firstSeenAt, since),
        isNull(offers.mergedInto),
        sql`${offers.triage} in ('new', 'shortlisted')`,
        sql`${applications.id} is null`,
        sql`${offers.score} is not null`,
        sql`${offers.scoreClass} is not null`,
      ),
    )
    .orderBy(sql`${offers.firstSeenAt} desc`)
    .limit(opts.limit ?? 400)
    .all();
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    companyName: r.companyName,
    score: r.score ?? 0,
    scoreClass: r.scoreClass ?? "weak",
    shortlisted: r.triage === "shortlisted",
    firstSeenAt: r.firstSeenAt,
  }));
}

export interface EligibilityReportRow {
  market: string;
  eligibility: string;
  applications: number;
  /** Applications whose offer's latest score is capped for the right to work. */
  capped: number;
  replied: number;
  interviewed: number;
}

/**
 * Applications by market × eligibility (work-eligibility "Eligibility backfill"), from each
 * offer's latest score. Offers not checked yet count as "unknown". Read-only.
 */
export function eligibilityReport(db: Db): EligibilityReportRow[] {
  const capReason = sql<
    string | null
  >`(select s.cap_reason from scores s where s.offer_id = ${offers.id} order by s.created_at desc, s.id desc limit 1)`;
  const apps = db
    .select({
      id: applications.id,
      firstResponseAt: applications.firstResponseAt,
      market: offers.market,
      eligibility: offers.eligibility,
      capReason,
    })
    .from(applications)
    .innerJoin(offers, eq(offers.id, applications.offerId))
    .all();
  const interviewed = new Set(
    db
      .select({ id: stageTransitions.applicationId, to: stageTransitions.toStage })
      .from(stageTransitions)
      .all()
      .filter((t) => INTERVIEW_REACHED.has(t.to))
      .map((t) => t.id),
  );
  const rows = new Map<string, EligibilityReportRow>();
  for (const a of apps) {
    const market = a.market ?? "unknown";
    const eligibility = a.eligibility ?? "unknown";
    const key = `${market}|${eligibility}`;
    const row = rows.get(key) ?? {
      market,
      eligibility,
      applications: 0,
      capped: 0,
      replied: 0,
      interviewed: 0,
    };
    row.applications++;
    if (a.capReason === "right_to_work") row.capped++;
    if (a.firstResponseAt) row.replied++;
    if (interviewed.has(a.id)) row.interviewed++;
    rows.set(key, row);
  }
  return [...rows.values()].sort(
    (a, b) =>
      MARKET_ORDER.indexOf(a.market) - MARKET_ORDER.indexOf(b.market) ||
      ELIGIBILITY_ORDER.indexOf(a.eligibility) - ELIGIBILITY_ORDER.indexOf(b.eligibility),
  );
}

const MARKET_ORDER = [...MARKET_VALUES, "unknown"];
const ELIGIBILITY_ORDER = [...ELIGIBILITY_VALUES, "unknown"];

export const CALIBRATION_BANDS = ["80+", "70–79", "60–69", "Below 60"] as const;
export type CalibrationBand = (typeof CALIBRATION_BANDS)[number];

export interface CalibrationRow {
  band: CalibrationBand;
  applications: number;
  replied: number;
  screened: number;
  /** Screenings ÷ applications; 0 without applications. */
  rate: number;
}

export interface CalibrationMarket {
  /** A market key, or "all". */
  market: string;
  previous: CalibrationRow[];
  current: CalibrationRow[];
}

export interface CalibrationReport {
  version: number;
  applications: number;
  /** Applications whose offer has a score at the current version. */
  withCurrent: number;
  /** Applications whose offer has a score from an older version. */
  withPrevious: number;
  markets: CalibrationMarket[];
}

function calibrationBand(score: number): CalibrationBand {
  if (score >= 80) return "80+";
  if (score >= 70) return "70–79";
  if (score >= 60) return "60–69";
  return "Below 60";
}

/**
 * Score calibration (recruiter-lens-fit D5): for each application, the previous score (latest
 * row below the current version) and the current one (latest row at it), banded and set
 * against screenings, per market and for all markets. Nothing is deleted or rewritten.
 */
export function scoreCalibration(db: Db, version: number): CalibrationReport {
  const apps = db
    .select({
      id: applications.id,
      offerId: applications.offerId,
      firstResponseAt: applications.firstResponseAt,
      market: offers.market,
    })
    .from(applications)
    .innerJoin(offers, eq(offers.id, applications.offerId))
    .all();
  const screened = new Set(
    db
      .select({ id: stageTransitions.applicationId, to: stageTransitions.toStage })
      .from(stageTransitions)
      .all()
      .filter((t) => INTERVIEW_REACHED.has(t.to))
      .map((t) => t.id),
  );
  // Latest row per offer and side, newest first.
  const rows = db
    .select({
      offerId: scores.offerId,
      overall: scores.overall,
      version: scores.scoringVersion,
    })
    .from(scores)
    .orderBy(sql`${scores.createdAt} desc`, sql`${scores.id} desc`)
    .all();
  const previous = new Map<number, number>();
  const current = new Map<number, number>();
  for (const r of rows) {
    const side = r.version >= version ? current : previous;
    if (!side.has(r.offerId)) side.set(r.offerId, r.overall);
  }
  const empty = (): CalibrationRow[] =>
    CALIBRATION_BANDS.map((band) => ({ band, applications: 0, replied: 0, screened: 0, rate: 0 }));
  const byMarket = new Map<string, CalibrationMarket>();
  const marketOf = (m: string) => {
    const entry = byMarket.get(m) ?? { market: m, previous: empty(), current: empty() };
    byMarket.set(m, entry);
    return entry;
  };
  const add = (list: CalibrationRow[], score: number, app: (typeof apps)[number]) => {
    const row = list.find((r) => r.band === calibrationBand(score));
    if (!row) return;
    row.applications++;
    if (app.firstResponseAt) row.replied++;
    if (screened.has(app.id)) row.screened++;
  };
  for (const app of apps) {
    for (const m of ["all", app.market ?? "unknown"]) {
      const entry = marketOf(m);
      const p = previous.get(app.offerId);
      const c = current.get(app.offerId);
      if (p !== undefined) add(entry.previous, p, app);
      if (c !== undefined) add(entry.current, c, app);
    }
  }
  for (const entry of byMarket.values())
    for (const r of [...entry.previous, ...entry.current])
      r.rate = r.applications ? r.screened / r.applications : 0;
  const order = ["all", ...MARKET_ORDER];
  return {
    version,
    applications: apps.length,
    withCurrent: apps.filter((a) => current.has(a.offerId)).length,
    withPrevious: apps.filter((a) => previous.has(a.offerId)).length,
    markets: [...byMarket.values()].sort(
      (a, b) => order.indexOf(a.market) - order.indexOf(b.market),
    ),
  };
}

/** The counts on the rail (redesign D1): new offers to review and live applications. */
export function navCounts(db: Db): { offersToReview: number; liveApplications: number } {
  const offersToReview = listOffers(db, {
    triage: ["new"],
    applied: "exclude",
    ineligible: "exclude",
    snoozed: "exclude",
    limit: 1,
  }).total;
  const closing = new Set<string>([
    ...CLOSING_STAGES,
    ...db
      .select({ key: customStages.key })
      .from(customStages)
      .where(eq(customStages.isClosing, true))
      .all()
      .map((s) => s.key),
  ]);
  const liveApplications = db
    .select({ stage: applications.stage })
    .from(applications)
    .all()
    .filter((a) => !closing.has(a.stage)).length;
  return { offersToReview, liveApplications };
}

/** A reply-rate row: applications, those with any reply, and the rate (0 without any). */
export interface ReplyRow {
  value: string;
  applications: number;
  replied: number;
  rate: number;
}

export interface ReplyMetrics {
  applications: number;
  replied: number;
  /** Applications with a contact made (recruiter, hiring manager or referral). */
  withContact: number;
  /** Applications to offers not eligible or likely not eligible, and their replies. */
  ineligible: { applications: number; replied: number };
  byContact: ReplyRow[];
  /** Conversations with a human whose day falls in the period (conversations-and-reposts). */
  conversations: number;
  /** Per market label: applications in the period linked to at least one conversation. */
  conversedByMarket: Record<string, number>;
  byMarket: ReplyRow[];
  byEligibility: ReplyRow[];
}

const rowsOf = <T>(list: T[], key: (a: T) => string, replied: (a: T) => boolean): ReplyRow[] => {
  const groups = new Map<string, T[]>();
  for (const a of list) groups.set(key(a), [...(groups.get(key(a)) ?? []), a]);
  return [...groups.entries()]
    .map(([value, g]) => {
      const r = g.filter(replied).length;
      return { value, applications: g.length, replied: r, rate: g.length ? r / g.length : 0 };
    })
    .sort((a, b) => b.rate - a.rate || b.applications - a.applications);
};

/**
 * What gets a human to reply (redesign D6): applications created in [since, until), with their
 * reply rate overall, by contact made, by market and by eligibility.
 */
export function replyMetrics(
  db: Db,
  opts: { since?: Date; until?: Date; homeCountry?: string | null } = {},
): ReplyMetrics {
  const apps = db
    .select({
      id: applications.id,
      appliedAt: applications.appliedAt,
      firstResponseAt: applications.firstResponseAt,
      contactType: applications.contactType,
      market: offers.market,
      eligibility: offers.eligibility,
    })
    .from(applications)
    .innerJoin(offers, eq(offers.id, applications.offerId))
    .all()
    .filter(
      (a) =>
        (!opts.since || a.appliedAt >= opts.since) && (!opts.until || a.appliedAt < opts.until),
    );
  const replied = (a: (typeof apps)[number]) => Boolean(a.firstResponseAt);
  // Conversations with a human (conversations-and-reposts D2): each counts once, and each of
  // its applications counts as one that reached a conversation.
  // Conversation days are the owner's local days (conversations-and-reposts D2).
  const day = (d: Date | undefined) => (d ? dayIn(d, appTimeZone()) : undefined);
  const from = day(opts.since);
  const to = day(opts.until);
  const conversationCount = (
    db.$client
      .prepare(
        `select count(*) n from conversations where (? is null or occurred_on >= ?) and (? is null or occurred_on < ?)`,
      )
      .get(from ?? null, from ?? null, to ?? null, to ?? null) as { n: number }
  ).n;
  const conversed = new Set(
    (
      db.$client
        .prepare("select distinct application_id id from conversation_applications")
        .all() as {
        id: number;
      }[]
    ).map((r) => r.id),
  );
  const ineligible = apps.filter(
    (a) => a.eligibility === "not_eligible" || a.eligibility === "likely_not_eligible",
  );
  return {
    applications: apps.length,
    replied: apps.filter(replied).length,
    withContact: apps.filter((a) => a.contactType && a.contactType !== "none").length,
    ineligible: { applications: ineligible.length, replied: ineligible.filter(replied).length },
    byContact: rowsOf(
      apps,
      (a) => (a.contactType ? CONTACT_LABELS[a.contactType] : "Unknown"),
      replied,
    ),
    byMarket: rowsOf(apps, (a) => marketLabel(a.market ?? "unknown", opts.homeCountry), replied),
    conversations: conversationCount,
    conversedByMarket: Object.fromEntries(
      rowsOf(
        apps.filter((a) => conversed.has(a.id)),
        (a) => marketLabel(a.market ?? "unknown", opts.homeCountry),
        () => true,
      ).map((r) => [r.value, r.applications]),
    ),
    byEligibility: rowsOf(
      apps,
      (a) => (a.eligibility ? ELIGIBILITY_LABELS[a.eligibility] : "Unknown"),
      replied,
    ),
  };
}

/** One row per source: the funnel and the response rate side by side (redesign D6). */
export interface SourceFunnelRow {
  sourceId: string;
  applications: number;
  responded: number;
  rate: number;
  medianDaysToFirstResponse: number | null;
  reached: Record<string, number>;
}

/** Merges the funnel by source with the response rate by source; the sources match. */
export function mergeSourceFunnel(
  funnel: DashboardMetrics["funnel"],
  responses: DashboardMetrics["responses"],
): SourceFunnelRow[] {
  return funnel.map((f) => {
    const r = responses.find((x) => x.sourceId === f.sourceId);
    return {
      sourceId: f.sourceId,
      applications: r?.applications ?? f.total,
      responded: r?.responded ?? 0,
      rate: r?.rate ?? 0,
      medianDaysToFirstResponse: r?.medianDaysToFirstResponse ?? null,
      reached: f.reached,
    };
  });
}
