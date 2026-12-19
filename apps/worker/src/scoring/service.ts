import {
  appTimeZone,
  LlmCapReachedError,
  LlmOutputError,
  LlmUnavailableError,
  NO_ELIGIBILITY_SIGNALS,
  RECRUITER_LENS_VERSION,
  SCORING_VERSION,
  applyRules,
  type ModelScore,
  budgetDay,
  nextMidnight,
  scoreOfferWithModel,
  withResearchedCompany,
  type CompanyProfile,
  type LlmBudget,
  type LlmClient,
  type OfferForLlm,
  normalizeRedFlags,
} from "@job-radar/core";
import {
  getOffer,
  latestScoresFromVersion,
  latestScoringVersion,
  offersAwaitingScore,
  outdatedScoreOfferIds,
  openOfferIds,
  shortlistedWithoutApplicationIds,
  recordScore,
  setScoreStatus,
  type Db,
  type Offer,
  type Score,
  activeLearnedPreferences,
  currentCompanyResearch,
} from "@job-radar/db";
import PQueue from "p-queue";
import { errorMessage, log } from "../log";
import type { Notifier } from "../notifier";
import type { ProfileService } from "../profile-service";

export function offerForLlm(o: Offer): OfferForLlm {
  return {
    title: o.title,
    companyName: o.companyName,
    companyWebsite: o.companyWebsite,
    location: o.location,
    remotePolicy: o.remotePolicy,
    regions: o.regions,
    engagementType: o.engagementType,
    compensation:
      o.compMin === null && o.compMax === null
        ? null
        : { min: o.compMin, max: o.compMax, currency: o.compCurrency, period: o.compPeriod },
    equityMin: o.equityMin,
    equityMax: o.equityMax,
    description: o.description,
    skills: o.skills,
    companyMeta: o.companyMeta,
    sourceUrl: o.sourceUrl,
  };
}

export type ScoredHook = (offer: Offer, score: Score) => void | Promise<void>;

export interface ScoringStatus {
  queued: number;
  pausedUntil: string | null;
  llm: "ok" | "not_authenticated" | "unavailable" | "unknown";
  llmMessage: string | null;
  budget: ReturnType<LlmBudget["summary"]>;
}

/** Offers queued by one sweep or one backfill batch. */
export const SWEEP_LIMIT = 200;

/** LLM work queue with concurrency 2 (design D6); degrades to "awaiting score". */
export class ScoringService {
  private readonly queue = new PQueue({ concurrency: 2 });
  private readonly queued = new Set<number>();
  private pausedUntil: Date | null = null;
  private llmState: ScoringStatus["llm"] = "unknown";
  private llmMessage: string | null = null;
  private hooks: ScoredHook[] = [];

  constructor(
    private readonly deps: {
      db: Db;
      profile: ProfileService;
      client: LlmClient;
      budget: LlmBudget;
      notifier: Notifier;
      now?: () => Date;
    },
  ) {}

  private now(): Date {
    return this.deps.now?.() ?? new Date();
  }

  onScored(hook: ScoredHook): void {
    this.hooks.push(hook);
  }

  /** Adds offers to the queue (no-op while paused; the sweep picks them up later). */
  enqueue(offerIds: number[]): number {
    if (this.isPaused()) return 0;
    let added = 0;
    for (const id of offerIds) {
      if (this.queued.has(id)) continue;
      this.queued.add(id);
      added++;
      void this.queue.add(async () => {
        try {
          if (!this.isPaused()) await this.scoreOne(id);
        } finally {
          this.queued.delete(id);
        }
      });
    }
    return added;
  }

  /** Re-queues every offer awaiting a score (startup, after midnight, after re-login). */
  sweep(limit = SWEEP_LIMIT): number {
    if (this.isPaused()) return 0;
    return this.enqueue(offersAwaitingScore(this.deps.db, limit).map((o) => o.id));
  }

  /** "Rescore open offers": previous scores stay in history. */
  rescoreOpen(): number {
    const ids = openOfferIds(this.deps.db);
    for (const id of ids) setScoreStatus(this.deps.db, id, "awaiting_score");
    this.pausedUntil = null;
    return this.enqueue(ids);
  }

  /**
   * "Rescore for eligibility" (work-eligibility D6): marks every offer whose latest score has an
   * older scoring version as awaiting a score, applied offers first, then open offers by score.
   * The queue scores them within the daily cap and the rest waits for the next day; the state
   * lives in the database, so it resumes after a restart. No new-offer alerts are sent for
   * them (see scoreOne).
   */
  backfill(): { applied: number; open: number } {
    const { applied, open } = outdatedScoreOfferIds(this.deps.db, SCORING_VERSION);
    const ids = [...applied, ...open];
    for (const id of ids) setScoreStatus(this.deps.db, id, "awaiting_score");
    // Only these offers, in this order, and at most one sweep's worth, so the daily cap keeps
    // room for new offers. The rest waits for the next sweep, which takes new offers first.
    this.enqueue(ids.slice(0, SWEEP_LIMIT));
    return { applied: applied.length, open: open.length };
  }

  /**
   * Recompute after a weight change (recruiter-lens-fit D4): every offer whose latest score has
   * the recruiter-lens sub-scores gets a new history row from its stored sub-scores and the
   * current weights, with model "recompute". No LLM call, so the daily cap does not apply, and
   * no alerts.
   */
  recomputeWeights(opts: { onlyStale?: boolean } = {}): number {
    const { db } = this.deps;
    const prefs = this.deps.profile.get()?.preferences;
    if (!prefs) return 0;
    const current = JSON.stringify(sortedKeys(prefs.scoring.weights));
    let n = 0;
    for (const row of latestScoresFromVersion(db, RECRUITER_LENS_VERSION)) {
      const offer = getOffer(db, row.offerId);
      // Only offers at rest: one awaiting a score, being scored or failed keeps that state
      // (recordScore would mark it scored and drop it from the queue).
      if (!offer || offer.scoreStatus !== "scored") continue;
      if (opts.onlyStale && JSON.stringify(sortedKeys(row.weights ?? {})) === current) continue;
      const model: ModelScore = {
        overall: row.modelOverall,
        skills_fit: row.skillsFit,
        seniority_fit: row.seniorityFit,
        rate_fit: row.rateFit,
        location_fit: row.locationFit,
        engagement_fit: row.engagementFit,
        transferable_fit: row.transferableFit ?? row.skillsFit,
        domain_fit: row.domainFit ?? row.skillsFit,
        critical_requirements: row.criticalRequirements ?? [],
        summary: row.rationale,
        reasons: row.reasons ?? [],
        // Flags the rules add are dropped and decided again with the current preferences.
        red_flags: normalizeRedFlags(row.redFlags).filter((f) => !RULE_FLAG.test(f.text)),
        service_lines: row.serviceLines,
        is_leadership: row.isLeadership,
        eligibility: {
          ...NO_ELIGIBILITY_SIGNALS,
          ...(row.eligibilitySignals as Partial<ModelScore["eligibility"]> | null),
        },
        company: { stage: "unknown", engineering_team_size: null },
      };
      const final = applyRules(model, offerForLlm(offer), prefs);
      recordScore(db, {
        offerId: row.offerId,
        overall: final.overall,
        modelOverall: final.modelOverall,
        regionBonus: final.regionBonus,
        preferredRegion: final.preferredRegion,
        skillsFit: row.skillsFit,
        seniorityFit: row.seniorityFit,
        rateFit: row.rateFit,
        locationFit: row.locationFit,
        engagementFit: row.engagementFit,
        scoreClass: final.scoreClass,
        rationale: row.rationale,
        reasons: row.reasons,
        redFlags: final.redFlags,
        serviceLines: row.serviceLines,
        isLeadership: row.isLeadership,
        recommendedCv: row.recommendedCv,
        cvReason: row.cvReason,
        cvGaps: row.cvGaps,
        cvVariantsHash: row.cvVariantsHash,
        scoringVersion: row.scoringVersion,
        eligibility: final.eligibility,
        eligibilityEvidence: final.evidence,
        eligibilitySignals: row.eligibilitySignals,
        market: final.market,
        capReason: final.capReason,
        eligibilityPenalty: final.eligibilityPenalty,
        transferableFit: row.transferableFit,
        domainFit: row.domainFit,
        criticalRequirements: row.criticalRequirements,
        criticalCoverage: final.criticalCoverage,
        weights: final.weights,
        model: "recompute",
        createdAt: this.now(),
      });
      n++;
    }
    if (n) log.info("scores recomputed for new weights", { offers: n });
    return n;
  }

  /**
   * "Refresh CV recommendations": rescores shortlisted offers without an application.
   * Returns how many were marked; while the daily cap is reached they wait as
   * "awaiting score" and the next sweep scores them.
   */
  refreshCvRecommendations(): number {
    const ids = shortlistedWithoutApplicationIds(this.deps.db);
    for (const id of ids) setScoreStatus(this.deps.db, id, "awaiting_score");
    this.enqueue(ids);
    return ids.length;
  }

  /**
   * Rescore one offer from its page (A-0073), also after "scoring failed": it waits as
   * "awaiting score" and is scored like any other offer, within the daily cap. A scoring pause
   * stays: the sweep after it ends scores the offer. Filtered offers are never scored.
   */
  rescore(offerId: number): "queued" | "waiting" | "filtered" | "missing" {
    const offer = getOffer(this.deps.db, offerId);
    if (!offer) return "missing";
    if (offer.triage === "filtered") return "filtered";
    setScoreStatus(this.deps.db, offerId, "awaiting_score");
    if (this.isPaused()) return "waiting";
    this.enqueue([offerId]);
    return "queued";
  }

  isPaused(): boolean {
    if (this.pausedUntil && this.pausedUntil <= this.now()) this.pausedUntil = null;
    return this.pausedUntil !== null;
  }

  async idle(): Promise<void> {
    await this.queue.onIdle();
  }

  status(): ScoringStatus {
    return {
      queued: this.queued.size,
      pausedUntil: this.pausedUntil?.toISOString() ?? null,
      llm: this.llmState,
      llmMessage: this.llmMessage,
      budget: this.deps.budget.summary(),
    };
  }

  async scoreOne(offerId: number): Promise<Score | null> {
    const { db } = this.deps;
    const offer = getOffer(db, offerId);
    if (!offer || offer.triage === "filtered") return null;
    const profile = this.deps.profile.get();
    if (!profile) {
      log.warn("scoring skipped: profile invalid", { offerId });
      return null; // stays awaiting_score
    }
    // A rescore of a score from an older version (the eligibility backfill) is not a new
    // match: it is recorded and shown in the activity, but sends no alert (D6).
    const previousVersion = latestScoringVersion(db, offerId);
    const quiet = previousVersion !== null && previousVersion < SCORING_VERSION;
    setScoreStatus(db, offerId, "scoring");
    const research = offer.companyId ? currentCompanyResearch(db, offer.companyId) : undefined;
    const companyProfile = (research?.profile as CompanyProfile | null | undefined) ?? null;
    try {
      const res = await scoreOfferWithModel(
        { client: this.deps.client, budget: this.deps.budget },
        profile,
        offerForLlm(offer),
        undefined,
        activeLearnedPreferences(db).map((l) => ({ text: l.text, polarity: l.polarity })),
        companyProfile && research?.finishedAt
          ? { profile: companyProfile, researchedAt: research.finishedAt }
          : null,
      );
      const final = applyRules(
        withResearchedCompany(res.score, companyProfile),
        offerForLlm(offer),
        profile.preferences,
      );
      const score = recordScore(db, {
        offerId,
        overall: final.overall,
        modelOverall: final.modelOverall,
        regionBonus: final.regionBonus,
        preferredRegion: final.preferredRegion,
        skillsFit: res.score.skills_fit,
        seniorityFit: res.score.seniority_fit,
        rateFit: res.score.rate_fit,
        locationFit: res.score.location_fit,
        engagementFit: res.score.engagement_fit,
        scoreClass: final.scoreClass,
        // The one-line summary goes in rationale, so every older reader keeps working (D1).
        rationale: res.score.summary,
        reasons: res.score.reasons,
        redFlags: final.redFlags,
        serviceLines: res.score.service_lines,
        isLeadership: res.score.is_leadership,
        recommendedCv: res.score.cv?.recommended ?? null,
        cvReason: res.score.cv?.reason ?? null,
        cvGaps: res.score.cv?.gaps ?? null,
        cvVariantsHash: this.deps.profile.variantsHash() || null,
        scoringVersion: SCORING_VERSION,
        eligibility: final.eligibility,
        eligibilityEvidence: final.evidence,
        eligibilitySignals: { ...res.score.eligibility, evidence: final.evidence },
        market: final.market,
        capReason: final.capReason,
        eligibilityPenalty: final.eligibilityPenalty,
        transferableFit: res.score.transferable_fit,
        domainFit: res.score.domain_fit,
        criticalRequirements: res.score.critical_requirements,
        criticalCoverage: final.criticalCoverage,
        weights: final.weights,
        model: res.model,
        createdAt: this.now(),
      });
      this.llmState = "ok";
      this.llmMessage = null;
      const updated = getOffer(db, offerId);
      if (updated && !quiet) {
        for (const hook of this.hooks) {
          await Promise.resolve(hook(updated, score)).catch((err: unknown) =>
            log.error("scored hook failed", { offerId, error: errorMessage(err) }),
          );
        }
      }
      return score;
    } catch (err) {
      if (err instanceof LlmCapReachedError) {
        setScoreStatus(db, offerId, "awaiting_score");
        this.pausedUntil = nextMidnight(this.now(), appTimeZone());
        this.queue.clear();
        this.queued.clear();
        return null;
      }
      if (err instanceof LlmUnavailableError) {
        setScoreStatus(db, offerId, "awaiting_score");
        this.llmState = err.reason === "not_authenticated" ? "not_authenticated" : "unavailable";
        this.llmMessage = err.message;
        // Retry in 30 minutes; the owner may log in meanwhile.
        this.pausedUntil = new Date(this.now().getTime() + 30 * 60_000);
        this.queue.clear();
        this.queued.clear();
        this.deps.notifier.notify({
          kind: "llm_unavailable",
          title: "Scoring paused: Claude Code is not available",
          body: err.message,
          dedupeKey: `llm_unavailable:${budgetDay(this.now())}`,
        });
        return null;
      }
      const message = err instanceof LlmOutputError ? err.message : errorMessage(err);
      setScoreStatus(db, offerId, "scoring_failed", message);
      log.warn("scoring failed", { offerId, error: message });
      return null;
    }
  }
}

/** New score weights: recompute every recruiter-lens score, with no LLM call (D4). */
export function recomputeOnWeightChange(profile: ProfileService, scoring: ScoringService): void {
  profile.onLoaded((previous, next) => {
    if (!previous) return void scoring.recomputeWeights({ onlyStale: true });
    const before = JSON.stringify(previous.preferences.scoring.weights);
    if (before !== JSON.stringify(next.preferences.scoring.weights)) scoring.recomputeWeights();
  });
  // Weights saved while the worker was stopped: scores made with other weights are recomputed
  // at start.
  if (profile.get()) scoring.recomputeWeights({ onlyStale: true });
}

/** Red flags that applyRules adds, as opposed to the model's own. */
const RULE_FLAG =
  /^(.+ right to work required|.+ residency required|Likely .+ only|Missing: .+|Rate below minimum .+)$/;

const sortedKeys = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
