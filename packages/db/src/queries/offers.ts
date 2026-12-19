import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  getTableColumns,
  inArray,
  isNotNull,
  isNull,
  like,
  lte,
  notInArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { Db } from "../client";
import {
  applications,
  companies,
  offerFeedback,
  offerLinks,
  offers,
  scores,
  sources,
  type EligibilityValue,
  type EngagementType,
  type RemotePolicy,
  type ScoreClass,
  type ScoreStatus,
  type TriageState,
} from "../schema";
import { addTimelineEvent, type DbOrTx } from "./timeline";
import { findCompanyByName } from "./companies";

export type Offer = typeof offers.$inferSelect;
export type NewOffer = typeof offers.$inferInsert;
export type Score = typeof scores.$inferSelect;
export type NewScore = typeof scores.$inferInsert;
export type Source = typeof sources.$inferSelect;
export type NewSource = typeof sources.$inferInsert;

// ---------- sources ----------

/** Inserts a source or updates its definition, keeping the owner's enabled flag and state. */
export function upsertSource(db: Db, input: NewSource): Source {
  return db
    .insert(sources)
    .values(input)
    .onConflictDoUpdate({
      target: sources.id,
      set: { type: input.type, name: input.name, requiresLogin: input.requiresLogin ?? false },
    })
    .returning()
    .get();
}

export function getSource(db: Db, id: string): Source | undefined {
  return db.select().from(sources).where(eq(sources.id, id)).get();
}

export function listSources(db: Db): Source[] {
  return db.select().from(sources).orderBy(asc(sources.name)).all();
}

export function updateSource(db: Db, id: string, patch: Partial<NewSource>): Source | undefined {
  return db
    .update(sources)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(sources.id, id))
    .returning()
    .get();
}

// ---------- companies ----------

export function upsertCompany(
  db: DbOrTx,
  input: {
    name: string;
    normalizedName: string;
    website?: string | null;
    meta?: Record<string, unknown>;
  },
) {
  // A merged name lands on the company it was merged into (target-companies D5).
  const existing = findCompanyByName(db, input.normalizedName);
  if (existing) {
    if ((input.website && !existing.website) || input.meta) {
      return (
        db
          .update(companies)
          .set({
            website: existing.website ?? input.website ?? null,
            meta: { ...existing.meta, ...(input.meta ?? {}) },
          })
          .where(eq(companies.id, existing.id))
          .returning()
          .get() ?? existing
      );
    }
    return existing;
  }
  return db
    .insert(companies)
    .values({
      name: input.name,
      normalizedName: input.normalizedName,
      website: input.website ?? null,
      meta: input.meta ?? {},
    })
    .returning()
    .get();
}

// ---------- offers ----------

export function getOffer(db: Db, id: number): Offer | undefined {
  return db.select().from(offers).where(eq(offers.id, id)).get();
}

export function findOfferBySourceExternalId(
  db: DbOrTx,
  sourceId: string,
  externalId: string,
): Offer | undefined {
  const link = db
    .select({ offerId: offerLinks.offerId })
    .from(offerLinks)
    .where(and(eq(offerLinks.sourceId, sourceId), eq(offerLinks.externalId, externalId)))
    .get();
  if (!link) return undefined;
  return db.select().from(offers).where(eq(offers.id, link.offerId)).get();
}

/** Cross-source duplicate: same company and normalized title, first seen since `since`. */
/** The offer with this external id from any source (e.g. "linkedin:123" from an email alert). */
export function findOfferByExternalId(db: DbOrTx, externalId: string): Offer | undefined {
  const link = db
    .select({ offerId: offerLinks.offerId })
    .from(offerLinks)
    .where(eq(offerLinks.externalId, externalId))
    .get();
  if (link) return db.select().from(offers).where(eq(offers.id, link.offerId)).get();
  return db.select().from(offers).where(eq(offers.externalId, externalId)).get();
}

export function findRecentDuplicate(
  db: DbOrTx,
  companyId: number,
  normalizedTitle: string,
  since: Date,
): Offer | undefined {
  const found = db
    .select()
    .from(offers)
    .where(
      and(
        eq(offers.companyId, companyId),
        eq(offers.normalizedTitle, normalizedTitle),
        gte(offers.firstSeenAt, since),
      ),
    )
    .orderBy(asc(offers.id))
    .get();
  // A repost merged into another offer: new sightings go to the offer it was kept as
  // (conversations-and-reposts D4).
  if (found?.mergedInto)
    return db.select().from(offers).where(eq(offers.id, found.mergedInto)).get() ?? found;
  return found;
}

/** Inserts an offer with its first source link and a timeline entry, in one transaction. */
export function insertOffer(db: Db, input: NewOffer): Offer {
  return db.transaction((tx) => {
    const offer = tx.insert(offers).values(input).returning().get();
    tx.insert(offerLinks)
      .values({
        offerId: offer.id,
        sourceId: offer.sourceId,
        externalId: offer.externalId,
        url: offer.sourceUrl,
      })
      .run();
    addTimelineEvent(tx, {
      offerId: offer.id,
      kind: offer.triage === "filtered" ? "offer_filtered" : "offer_ingested",
      message:
        offer.triage === "filtered"
          ? `Filtered: ${offer.triageReason ?? "pre-filter"}`
          : `Ingested from ${offer.sourceId}`,
    });
    return offer;
  });
}

/** Links another source URL to an existing offer (idempotent) and bumps last-seen time. */
export function addOfferLink(
  db: DbOrTx,
  offerId: number,
  link: { sourceId: string; externalId: string; url: string },
): boolean {
  const inserted = db
    .insert(offerLinks)
    .values({ offerId, ...link })
    .onConflictDoNothing()
    .run().changes;
  db.update(offers).set({ lastSeenAt: new Date() }).where(eq(offers.id, offerId)).run();
  if (inserted > 0 && link.sourceId) {
    addTimelineEvent(db, {
      offerId,
      kind: "offer_link_added",
      message: `Also listed on ${link.sourceId}`,
      data: { url: link.url },
    });
  }
  return inserted > 0;
}

export function offerLinksFor(db: Db, offerId: number) {
  return db
    .select()
    .from(offerLinks)
    .where(eq(offerLinks.offerId, offerId))
    .orderBy(asc(offerLinks.seenAt))
    .all();
}

export interface TriageFeedback {
  reasons?: string[];
  note?: string | null;
  /** False when the owner chose "Don't learn from this". */
  learnable?: boolean;
  /** Who made the change when it was not the app, e.g. "claude-desktop" (mcp-server D5). */
  via?: string;
}

/**
 * Changes the triage state. Dismissals and shortlists are recorded as feedback for learning;
 * an earlier dismissal or shortlist of the offer is withdrawn (the owner changed their mind).
 */
export function setTriage(
  db: Db,
  offerId: number,
  triage: TriageState,
  reason?: string | null,
  feedback: TriageFeedback = {},
) {
  return db.transaction((tx) => {
    const offer = tx
      .update(offers)
      // A dismissed offer is no longer snoozed: no "Back from snooze" for it (redesign review).
      .set({
        triage,
        triageReason: reason ?? null,
        updatedAt: new Date(),
        ...(triage === "dismissed" ? { snoozedUntil: null } : {}),
      })
      .where(eq(offers.id, offerId))
      .returning()
      .get();
    if (!offer) throw new Error(`Offer ${offerId} not found`);
    if (triage === "new" || triage === "dismissed" || triage === "shortlisted") {
      tx.update(offerFeedback)
        .set({ withdrawnAt: new Date() })
        .where(
          and(
            eq(offerFeedback.offerId, offerId),
            inArray(offerFeedback.kind, ["dismissed", "shortlisted"]),
            isNull(offerFeedback.withdrawnAt),
          ),
        )
        .run();
    }
    if (triage === "dismissed" || triage === "shortlisted") {
      tx.insert(offerFeedback)
        .values({
          offerId,
          kind: triage,
          reasons: triage === "dismissed" ? (feedback.reasons ?? []) : [],
          note: triage === "dismissed" ? (feedback.note ?? null) : null,
          learnable: feedback.learnable ?? true,
        })
        .run();
    }
    addTimelineEvent(tx, {
      offerId,
      kind: "triage_changed",
      message: reason ? `Marked ${triage}: ${reason}` : `Marked ${triage}`,
      data: { triage, ...(feedback.via ? { via: feedback.via } : {}) },
    });
    return offer;
  });
}

export function setScoreStatus(
  db: DbOrTx,
  offerId: number,
  status: ScoreStatus,
  error: string | null = null,
) {
  db.update(offers)
    .set({ scoreStatus: status, scoreError: error, updatedAt: new Date() })
    .where(eq(offers.id, offerId))
    .run();
}

/** Stores a new score (history is kept) and denormalizes it on the offer. */
export function recordScore(db: Db, input: NewScore): Score {
  return db.transaction((tx) => {
    const score = tx.insert(scores).values(input).returning().get();
    tx.update(offers)
      .set({
        score: score.overall,
        scoreClass: score.scoreClass,
        eligibility: score.eligibility,
        market: score.market,
        scoreStatus: "scored",
        scoreError: null,
        updatedAt: new Date(),
      })
      .where(eq(offers.id, score.offerId))
      .run();
    addTimelineEvent(tx, {
      offerId: score.offerId,
      kind: "scored",
      message: `Scored ${score.overall} (${score.scoreClass}) with ${score.model}`,
      data: { scoreId: score.id },
    });
    return score;
  });
}

export function scoreHistory(db: Db, offerId: number): Score[] {
  return db
    .select()
    .from(scores)
    .where(eq(scores.offerId, offerId))
    .orderBy(desc(scores.createdAt), desc(scores.id))
    .all();
}

/**
 * Offers awaiting a score, in the order the queue takes them: never-scored offers first (new
 * offers are not held behind a backfill), then rescores of offers with an application, then
 * the rest by score, highest first (work-eligibility D6).
 */
export function offersAwaitingScore(db: Db, limit = 50): Offer[] {
  return db
    .select()
    .from(offers)
    .where(
      and(
        eq(offers.scoreStatus, "awaiting_score"),
        sql`${offers.triage} <> 'filtered'`,
        // Merged reposts are never scored (conversations-and-reposts D4).
        isNull(offers.mergedInto),
      ),
    )
    .orderBy(
      sql`case when ${offers.score} is null then 0 when exists (select 1 from applications a where a.offer_id = ${offers.id}) then 1 else 2 end`,
      desc(offers.score),
      asc(offers.id),
    )
    .limit(limit)
    .all();
}

/**
 * The latest score of every offer whose latest score has at least this scoring version and the
 * recruiter-lens sub-scores, for a
 * recompute after a weight change (recruiter-lens-fit D4). Filtered offers are left out.
 */
export function latestScoresFromVersion(db: Db, version: number): Score[] {
  return db
    .select(getTableColumns(scores))
    .from(scores)
    .innerJoin(offers, eq(offers.id, scores.offerId))
    .where(
      and(
        sql`${offers.triage} <> 'filtered'`,
        gte(scores.scoringVersion, version),
        isNotNull(scores.transferableFit),
        sql`${scores.id} = (select s.id from scores s where s.offer_id = ${scores.offerId} order by s.created_at desc, s.id desc limit 1)`,
      ),
    )
    .all();
}

/** The scoring version of an offer's latest score, or null when it was never scored. */
export function latestScoringVersion(db: Db, offerId: number): number | null {
  const row = db
    .select({ v: scores.scoringVersion })
    .from(scores)
    .where(eq(scores.offerId, offerId))
    .orderBy(desc(scores.createdAt), desc(scores.id))
    .limit(1)
    .get();
  return row?.v ?? null;
}

/**
 * Offers whose latest score has an older scoring version (work-eligibility D6): those with an
 * application, then open ones by score, highest first. Filtered offers are left out.
 */
export function outdatedScoreOfferIds(
  db: Db,
  version: number,
): { applied: number[]; open: number[] } {
  const latestVersion = sql<number>`(select s.scoring_version from scores s where s.offer_id = ${offers.id} order by s.created_at desc, s.id desc limit 1)`;
  const hasApplication = sql`exists (select 1 from applications a where a.offer_id = ${offers.id})`;
  const outdated = and(
    sql`${offers.triage} <> 'filtered'`,
    sql`${latestVersion} < ${version}`,
    isNull(offers.mergedInto),
  );
  const ids = (where: SQL | undefined) =>
    db
      .select({ id: offers.id })
      .from(offers)
      .where(where)
      .orderBy(desc(offers.score), asc(offers.id))
      .all()
      .map((r) => r.id);
  return {
    applied: ids(and(outdated, hasApplication)),
    open: ids(
      and(
        outdated,
        sql`not ${hasApplication}`,
        inArray(offers.triage, ["new", "shortlisted", "dismissed"]),
      ),
    ),
  };
}

/** Open = not archived, not filtered and without an application. */
export function openOfferIds(db: Db): number[] {
  return db
    .select({ id: offers.id })
    .from(offers)
    .where(
      and(
        isNull(offers.mergedInto),
        inArray(offers.triage, ["new", "shortlisted", "dismissed"]),
        sql`not exists (select 1 from applications a where a.offer_id = ${offers.id})`,
      ),
    )
    .all()
    .map((r) => r.id);
}

/** Shortlisted offers without an application: the ones a CV recommendation refresh rescores. */
export function shortlistedWithoutApplicationIds(db: Db): number[] {
  return db
    .select({ id: offers.id })
    .from(offers)
    .where(
      and(
        eq(offers.triage, "shortlisted"),
        sql`not exists (select 1 from applications a where a.offer_id = ${offers.id})`,
      ),
    )
    .all()
    .map((r) => r.id);
}

/**
 * Shortlisted offers (without an application) whose latest score saw other CV variants
 * than `variantsHash`: the count behind "Refresh CV recommendations (N)".
 */
export function staleCvRecommendationCount(db: Db, variantsHash: string): number {
  const row = db.$client
    .prepare(
      `select count(*) as n from offers o
       where o.triage = 'shortlisted'
         and not exists (select 1 from applications a where a.offer_id = o.id)
         and coalesce((select s.cv_variants_hash from scores s where s.offer_id = o.id
                        order by s.created_at desc, s.id desc limit 1), '') <> ?`,
    )
    .get(variantsHash) as { n: number };
  return row.n;
}

export interface OfferFilters {
  scoreClass?: ScoreClass[];
  triage?: TriageState[];
  sourceId?: string[];
  engagementType?: EngagementType[];
  remotePolicy?: RemotePolicy[];
  minScore?: number;
  maxScore?: number;
  /** Rate range on the stated minimum, in minor units of the offer's currency. */
  minRate?: number;
  maxRate?: number;
  postedAfter?: Date;
  search?: string;
  sort?: "score" | "posted" | "company" | "title" | "rate" | "created";
  direction?: "asc" | "desc";
  limit?: number;
  offset?: number;
  /** Offers with an application: listed ("include", default) or left out ("exclude"). */
  applied?: "include" | "exclude";
  /** Only offers with these eligibility statuses (work-eligibility D7). */
  eligibility?: EligibilityValue[];
  /**
   * Offers that are not eligible or likely not eligible: listed ("include", default) or left
   * out ("exclude", the list's "Show not eligible" off). An eligibility filter overrides it.
   */
  ineligible?: "include" | "exclude";
  /**
   * Offers snoozed past `now` (redesign D5): listed ("include", default), left out ("exclude",
   * the list's default) or the only ones listed ("only").
   */
  snoozed?: "include" | "exclude" | "only";
  /** The time snoozes are compared with; defaults to the current time. */
  now?: Date;
}

/** Statuses the offers list hides while "Show not eligible" is off. */
export const HIDDEN_ELIGIBILITY: EligibilityValue[] = ["not_eligible", "likely_not_eligible"];

/** A listed offer with its application's pipeline stage (null without an application). */
export type OfferListRow = Offer & { applicationStage: string | null };

function offerWhere(f: OfferFilters): SQL | undefined {
  // Offers merged into another as a repost are hidden everywhere (conversations-and-reposts D4).
  const conditions: SQL[] = [isNull(offers.mergedInto)];
  if (f.scoreClass?.length) conditions.push(inArray(offers.scoreClass, f.scoreClass));
  if (f.triage?.length) conditions.push(inArray(offers.triage, f.triage));
  if (f.sourceId?.length) conditions.push(inArray(offers.sourceId, f.sourceId));
  if (f.engagementType?.length) conditions.push(inArray(offers.engagementType, f.engagementType));
  if (f.remotePolicy?.length) conditions.push(inArray(offers.remotePolicy, f.remotePolicy));
  if (f.eligibility?.length) conditions.push(inArray(offers.eligibility, f.eligibility));
  if (f.minScore !== undefined) conditions.push(gte(offers.score, f.minScore));
  if (f.maxScore !== undefined) conditions.push(lte(offers.score, f.maxScore));
  if (f.minRate !== undefined) conditions.push(gte(offers.compMin, f.minRate));
  if (f.maxRate !== undefined) conditions.push(lte(offers.compMin, f.maxRate));
  if (f.postedAfter) conditions.push(gte(offers.postedAt, f.postedAfter));
  if (f.search?.trim()) {
    const q = `%${f.search.trim().replace(/[%_]/g, "")}%`;
    const match = or(
      like(offers.title, q),
      like(offers.companyName, q),
      like(offers.description, q),
      like(offers.location, q),
    );
    if (match) conditions.push(match);
  }
  return conditions.length ? and(...conditions) : undefined;
}

export function listOffers(
  db: Db,
  f: OfferFilters = {},
): {
  rows: OfferListRow[];
  total: number;
  appliedHidden: number;
  ineligibleHidden: number;
  snoozedHidden: number;
} {
  const base = offerWhere(f);
  const notApplied = f.applied === "exclude" ? isNull(applications.id) : undefined;
  // Offers without a status (not checked yet) are always listed.
  const hideIneligible = f.ineligible === "exclude" && !f.eligibility?.length;
  const eligibleEnough = hideIneligible
    ? or(isNull(offers.eligibility), notInArray(offers.eligibility, HIDDEN_ELIGIBILITY))
    : undefined;
  const now = f.now ?? new Date();
  const snoozedNow = and(isNotNull(offers.snoozedUntil), gt(offers.snoozedUntil, now));
  const notSnoozed = or(isNull(offers.snoozedUntil), lte(offers.snoozedUntil, now));
  const snooze =
    f.snoozed === "exclude" ? notSnoozed : f.snoozed === "only" ? snoozedNow : undefined;
  const where = and(base, notApplied, eligibleEnough, snooze);
  const dir = f.direction === "asc" ? asc : desc;
  const sortColumn = {
    score: offers.score,
    posted: offers.postedAt,
    company: offers.companyName,
    title: offers.title,
    rate: offers.compMin,
    created: offers.createdAt,
  }[f.sort ?? "score"];
  // One application per offer at most, so the join never duplicates rows.
  const rows = db
    .select({ ...getTableColumns(offers), applicationStage: applications.stage })
    .from(offers)
    .leftJoin(applications, eq(applications.offerId, offers.id))
    .where(where)
    .orderBy(sql`${sortColumn} is null`, dir(sortColumn), desc(offers.id))
    .limit(f.limit ?? 100)
    .offset(f.offset ?? 0)
    .all();
  const count = (w: SQL | undefined) =>
    db
      .select({ n: sql<number>`count(*)` })
      .from(offers)
      .leftJoin(applications, eq(applications.offerId, offers.id))
      .where(w)
      .get()?.n ?? 0;
  const total = count(where);
  const appliedHidden =
    f.applied === "exclude" ? count(and(base, eligibleEnough, isNotNull(applications.id))) : 0;
  const ineligibleHidden = hideIneligible
    ? count(and(base, notApplied, inArray(offers.eligibility, HIDDEN_ELIGIBILITY)))
    : 0;
  const snoozedHidden =
    f.snoozed === "exclude" ? count(and(base, notApplied, eligibleEnough, snoozedNow)) : 0;
  return { rows, total, appliedHidden, ineligibleHidden, snoozedHidden };
}

/**
 * A stored offer whose company was unknown (or an id) gets the real company from a later sighting
 * (simpleapply-dover-fixes D3). Only company fields and, when given, the description change.
 */
export function correctOfferCompany(
  db: DbOrTx,
  offerId: number,
  input: {
    companyId: number;
    companyName: string;
    companyWebsite: string | null;
    description?: string | undefined;
  },
): void {
  db.update(offers)
    .set({
      companyId: input.companyId,
      companyName: input.companyName,
      companyWebsite: input.companyWebsite,
      ...(input.description ? { description: input.description } : {}),
      updatedAt: new Date(),
    })
    .where(eq(offers.id, offerId))
    .run();
}

/** Recomputes every offer's normalized title in one transaction; returns how many changed. */
export function recomputeNormalizedTitles(db: Db, normalize: (title: string) => string): number {
  return db.transaction((tx) => {
    let changed = 0;
    const rows = tx
      .select({ id: offers.id, title: offers.title, normalizedTitle: offers.normalizedTitle })
      .from(offers)
      .all();
    for (const r of rows) {
      const next = normalize(r.title);
      if (next === r.normalizedTitle) continue;
      tx.update(offers).set({ normalizedTitle: next }).where(eq(offers.id, r.id)).run();
      changed++;
    }
    return changed;
  });
}

export function touchOffer(db: DbOrTx, offerId: number, at = new Date()): void {
  db.update(offers).set({ lastSeenAt: at }).where(eq(offers.id, offerId)).run();
}

/** After a restart, offers left mid-scoring go back to the queue. */
export function resetInterruptedScoring(db: Db): number {
  return db
    .update(offers)
    .set({ scoreStatus: "awaiting_score" })
    .where(eq(offers.scoreStatus, "scoring"))
    .run().changes;
}

/**
 * Applies the excluded-companies list to stored offers: open offers from an excluded company
 * become "filtered", and offers filtered only for a company that is no longer excluded go
 * back to "new" (queued for scoring if they never were). Offers with an application are left alone.
 */
export function applyCompanyExclusions(
  db: Db,
  matches: (companyName: string) => string | null,
  reasonFor: (company: string) => string,
  reasonPrefix = "Excluded company",
): { hidden: number; restored: number } {
  const candidates = db
    .select({
      id: offers.id,
      companyName: offers.companyName,
      triage: offers.triage,
      triageReason: offers.triageReason,
      scoreStatus: offers.scoreStatus,
    })
    .from(offers)
    .where(
      and(
        or(
          inArray(offers.triage, ["new", "shortlisted"]),
          and(eq(offers.triage, "filtered"), like(offers.triageReason, `${reasonPrefix}%`)),
        ),
        sql`not exists (select 1 from applications a where a.offer_id = ${offers.id})`,
      ),
    )
    .all();
  let hidden = 0;
  let restored = 0;
  for (const o of candidates) {
    const company = matches(o.companyName);
    if (company && o.triage !== "filtered") {
      setTriage(db, o.id, "filtered", reasonFor(company));
      hidden++;
    } else if (!company && o.triage === "filtered") {
      setTriage(db, o.id, "new");
      if (o.scoreStatus === "not_scored") setScoreStatus(db, o.id, "awaiting_score");
      restored++;
    }
  }
  return { hidden, restored };
}

/**
 * Re-applies the remote-only rule to open hybrid offers without an application when the
 * hybrid regions change (location-preferred-regions D2). `reasonFor` returns the filter reason
 * for an offer, or null when it passes; only offers filtered with exactly `hybridReason` return.
 */
export function applyHybridRegions(
  db: Db,
  reasonFor: (offer: { location: string | null; regions: string[] }) => string | null,
  hybridReason = "Not remote (hybrid)",
): { filtered: number; restored: number } {
  const candidates = db
    .select({
      id: offers.id,
      location: offers.location,
      regions: offers.regions,
      triage: offers.triage,
      scoreStatus: offers.scoreStatus,
    })
    .from(offers)
    .where(
      and(
        eq(offers.remotePolicy, "hybrid"),
        or(
          inArray(offers.triage, ["new", "shortlisted"]),
          and(eq(offers.triage, "filtered"), eq(offers.triageReason, hybridReason)),
        ),
        sql`not exists (select 1 from applications a where a.offer_id = ${offers.id})`,
      ),
    )
    .all();
  let filtered = 0;
  let restored = 0;
  for (const o of candidates) {
    const reason = reasonFor(o);
    if (reason && o.triage !== "filtered") {
      setTriage(db, o.id, "filtered", reason);
      filtered++;
    } else if (!reason && o.triage === "filtered") {
      setTriage(db, o.id, "new");
      if (o.scoreStatus === "not_scored") setScoreStatus(db, o.id, "awaiting_score");
      restored++;
    }
  }
  return { filtered, restored };
}

/**
 * Snoozes an offer until a time (redesign D5): it keeps its triage state, leaves the offers to
 * review until then, and its timeline records the snooze. No model is called.
 */
export function snoozeOffer(db: Db, offerId: number, until: Date): Offer {
  return db.transaction((tx) => {
    const offer = tx
      .update(offers)
      .set({ snoozedUntil: until, updatedAt: new Date() })
      .where(eq(offers.id, offerId))
      .returning()
      .get();
    if (!offer) throw new Error(`Offer ${offerId} not found`);
    addTimelineEvent(tx, {
      offerId,
      kind: "snoozed",
      message: `Snoozed until ${until.toISOString().slice(0, 10)}`,
      data: { until: until.toISOString() },
    });
    return offer;
  });
}

/** Ends a snooze now, with a timeline note. */
export function unsnoozeOffer(db: Db, offerId: number): Offer {
  return db.transaction((tx) => {
    const offer = tx
      .update(offers)
      .set({ snoozedUntil: null, updatedAt: new Date() })
      .where(eq(offers.id, offerId))
      .returning()
      .get();
    if (!offer) throw new Error(`Offer ${offerId} not found`);
    addTimelineEvent(tx, { offerId, kind: "unsnoozed", message: "Snooze ended" });
    return offer;
  });
}

/**
 * The daily pass (redesign D5): offers whose snooze has run out get a "Back from snooze" note
 * and their date cleared. Returns how many came back. The offers lists already include them
 * from that time; this only writes the note.
 */
export function returnFromSnooze(db: Db, now = new Date()): number {
  const due = db
    .select({ id: offers.id })
    .from(offers)
    .where(and(isNotNull(offers.snoozedUntil), lte(offers.snoozedUntil, now)))
    .all();
  for (const { id } of due)
    db.transaction((tx) => {
      tx.update(offers).set({ snoozedUntil: null }).where(eq(offers.id, id)).run();
      addTimelineEvent(tx, {
        offerId: id,
        kind: "back_from_snooze",
        message: "Back from snooze",
        at: now,
      });
    });
  return due.length;
}
