// Hard eligibility rules and score classes (job-scoring spec). Deterministic, applied after
// the model so the caps hold even if the model is wrong or manipulated.
import { regionMatch } from "../offers/regions";
import type { Compensation } from "../offers/types";
import type { Preferences, ScoreWeights } from "../profile/schema";
import {
  homeCountryOf,
  likelyIneligible,
  marketOf,
  quotedEvidence,
  statedSponsorship,
  type EligibilityStatus,
  type Market,
} from "./eligibility";
import { foldText } from "../text/quote";
import { canonicalPlace, rightToWorkCovers } from "./places";
import { criticalCoverage, weightedOverall } from "./recruiter";
import type { ModelScore, RedFlag } from "./schema";

export const ELIGIBILITY_CAP = 30;
export { RECRUITER_LENS_VERSION, SCORING_VERSION } from "./version";
/** Hours used to compare salaries with hourly rates: 220 working days × 8 h. */
export const HOURS_PER_YEAR = 1760;

export type ScoreClass = "strong" | "possible" | "weak";

export interface RuleInput {
  title: string;
  location?: string | null;
  regions: string[];
  description: string;
  compensation: Compensation | null;
  companyMeta: Record<string, unknown>;
}

export interface FinalScore {
  overall: number;
  modelOverall: number;
  scoreClass: ScoreClass;
  /** Red flags with the offer's words when they come from it (cited-generated-text D3). */
  redFlags: RedFlag[];
  capped: boolean;
  /** Points added for a preferred region (0 when none or when capped). */
  regionBonus: number;
  /** The preferred region that earned the bonus. */
  preferredRegion: string | null;
  /** Work eligibility decided from the signals and the profile (work-eligibility D3). */
  eligibility: EligibilityStatus;
  /** The rule that capped the score, if any. */
  capReason: CapReason | null;
  /** Points taken by the likely-ineligible penalty (0 when it does not apply). */
  eligibilityPenalty: number;
  market: Market;
  /** The model's evidence quotes that appear in the offer text. */
  evidence: string[];
  /** Job Radar's weighted overall before the cap, penalty and bonus (recruiter-lens-fit D1). */
  baseOverall: number;
  /** Critical-requirement coverage, 0–100. */
  criticalCoverage: number;
  /** The weights used, stored so a recompute can be traced. */
  weights: ScoreWeights;
}

export type CapReason = "rate" | "right_to_work";

/** Places the owner may work from: their right-to-work list (work-eligibility D1). */
export function ownerCovers(place: string, prefs: Preferences): boolean {
  return rightToWorkCovers(place, prefs.owner.work_authorization);
}

const RESIDENCY_PATTERNS: { re: RegExp; place: string }[] = [
  {
    re: /\b(us|u\.s\.) citizen(ship)?\/visa only|\bus citizens? only\b|must be (a )?(us|u\.s\.) citizen|(us|u\.s\.) work authori[sz]ation (is )?required|authori[sz]ed to work in the (us|united states)|must (be located|reside|live) in the (us|united states|u\.s\.)|remote \((us|usa|united states)\)|\(us only\)|\busa only\b|\bus only\b|security clearance/i,
    place: "US",
  },
  {
    re: /must (be located|reside|live) in (the )?(uk|united kingdom)|right to work in the (uk|united kingdom|u\.k\.)|(eligible|authori[sz]ed|entitled) to work in the (uk|united kingdom)|\buk only\b|remote \(uk\)/i,
    place: "UK",
  },
  {
    re: /must (be located|reside|live) in canada|canada only|remote \(canada\)|(right|eligible|authori[sz]ed|entitled) to work in canada/i,
    place: "Canada",
  },
];

const ruleText = (offer: RuleInput) =>
  [offer.title, offer.location ?? "", offer.description.slice(0, 6000)].join("\n");

/**
 * Residency or right-to-work requirements stated in the offer text, the backstop for the
 * model's restricted_to. Sponsorship never removes a place here: whether it lifts the
 * requirement depends on the owner (applyRules), for every place alike.
 */
export function statedResidency(offer: RuleInput): string[] {
  const text = ruleText(offer);
  const found = new Set<string>();
  for (const { re, place } of RESIDENCY_PATTERNS) if (re.test(text)) found.add(place);
  return [...found];
}

/** Words only, space-padded, so " us " matches the word and not "business". */
const asWords = (s: string) =>
  ` ${foldText(s)
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;

/**
 * The first eligibility quote that names the place (or one part of "US/Canada"), so a flag never
 * carries a quote about another country (cited-generated-text D3); null when none does.
 */
export function quoteAbout(evidence: readonly string[], place: string): string | null {
  const parts = place
    .split("/")
    .map((p) => asWords(p))
    .filter((p) => p.trim());
  return evidence.find((q) => parts.some((p) => asWords(q).includes(p))) ?? null;
}

/** The offer text quotes are checked against: what the model was shown of it (title, location,
 * regions and description). */
export function offerQuoteText(
  offer: Pick<RuleInput, "title" | "location" | "regions" | "description">,
): string {
  return [offer.title, offer.location ?? "", offer.regions.join(", "), offer.description].join(
    "\n",
  );
}

/** Hourly equivalent of a stated rate, or null when it cannot be compared. */
export function hourlyEquivalent(
  c: Compensation | null,
): { value: number; currency: string } | null {
  if (!c || !c.currency || !c.period) return null;
  const amount = (c.max ?? c.min ?? 0) / 100; // compare the top of the range (most favorable)
  if (!amount) return null;
  const perHour: Record<string, number | null> = {
    hour: amount,
    day: amount / 8,
    week: amount / 40,
    month: (amount * 12) / HOURS_PER_YEAR,
    year: amount / HOURS_PER_YEAR,
    project: null,
  };
  const value = perHour[c.period];
  return value === null || value === undefined ? null : { value, currency: c.currency };
}

/** Red flag when the stated rate is below the owner's minimum, else null. */
export function rateBelowMinimum(c: Compensation | null, prefs: Preferences): string | null {
  if (!c || !c.currency) return null;
  const top = (c.max ?? c.min ?? 0) / 100;
  if (c.period === "day" && c.currency === "EUR" && top < prefs.rates.min_daily_eur) {
    return `Rate below minimum (${top} EUR/day < ${prefs.rates.min_daily_eur} EUR/day)`;
  }
  const hourly = hourlyEquivalent(c);
  const min = hourly ? prefs.rates.min_hourly[hourly.currency] : undefined;
  if (!hourly || min === undefined) return null;
  if (hourly.value < min) {
    return `Rate below minimum (≈${Math.round(hourly.value)} ${hourly.currency}/h < ${min} ${hourly.currency}/h)`;
  }
  return null;
}

const STAGE_ORDER = ["pre-seed", "seed", "series-a", "series-b", "series-c", "later", "public"];

export function classify(
  score: number,
  thresholds: { strong: number; possible: number },
): ScoreClass {
  if (score >= thresholds.strong) return "strong";
  if (score >= thresholds.possible) return "possible";
  return "weak";
}

export function applyRules(model: ModelScore, offer: RuleInput, prefs: Preferences): FinalScore {
  // Text → quote; the first quote for a text wins (cited-generated-text D3).
  const flags = new Map<string, string | null>();
  const flag = (text: string, quote: string | null = null) => {
    const t = text.trim();
    if (t && !flags.has(t)) flags.set(t, quote);
  };
  for (const f of model.red_flags) flag(f.text, f.quote);
  const signals = model.eligibility;
  const evidence = quotedEvidence(signals.evidence, offerQuoteText(offer));

  // 0. Job Radar's weighted overall from the sub-scores (recruiter-lens-fit D1). The model's
  // own overall is kept only for comparison.
  const weights = prefs.scoring.weights;
  const coverage = criticalCoverage(model.critical_requirements, model.skills_fit);
  const base = weightedOverall(model, coverage, weights);
  for (const item of model.critical_requirements)
    if (item.status === "missing") flag(`Missing: ${item.requirement}`);
  const rightToWork = prefs.owner.work_authorization;
  let capReason: CapReason | null = null;

  // 1. The hard cap: a stated rate below the minimum, then the right to work.
  const rateFlag = rateBelowMinimum(offer.compensation, prefs);
  if (rateFlag) {
    capReason = "rate";
    flag(rateFlag);
  }

  // 2. Sponsorship lift: an offer that sponsors a visa or supports relocation, for an owner open
  // to relocating with sponsorship. The offer text backs up the model for every place.
  const text = statedSponsorship(ruleText(offer));
  const sponsorship = text.sponsorship !== "not_stated" ? text.sponsorship : signals.sponsorship;
  // A stated refusal in the text wins over the model; relocation help alone never lifts a
  // requirement the offer says it will not sponsor.
  const relocation =
    text.relocation === "refused"
      ? false
      : signals.relocation_support || text.relocation === "offered";
  const liftAvailable =
    prefs.owner.open_to_sponsorship &&
    sponsorship !== "refused" &&
    (sponsorship === "offered" || relocation);

  const required = new Set(
    [...signals.restricted_to, ...statedResidency(offer)].map(canonicalPlace),
  );
  const missing = [...required].filter((p) => !ownerCovers(p, prefs));
  let eligibility: EligibilityStatus = "eligible";
  if (missing.length) {
    if (liftAvailable) eligibility = "sponsorship_available";
    else {
      eligibility = "not_eligible";
      capReason ??= "right_to_work";
      for (const place of missing)
        flag(`${place} right to work required`, quoteAbout(evidence, place));
    }
  }

  // 3. The likely-ineligible penalty: located only where the owner has no right to work.
  let eligibilityPenalty = 0;
  if (eligibility === "eligible") {
    const likely = likelyIneligible(signals, rightToWork);
    if (likely && liftAvailable) eligibility = "sponsorship_available";
    else if (likely) {
      eligibility = "likely_not_eligible";
      // Never on a capped offer: the cap already holds the score down.
      eligibilityPenalty = capReason ? 0 : prefs.scoring.likely_ineligible_penalty;
      flag(`Likely ${likely.place} only`, quoteAbout(evidence, likely.place));
    }
  }

  // Leadership roles: company stage and size vs target.
  if (model.is_leadership) {
    const target = prefs.leadership_target;
    const teamSize =
      model.company.engineering_team_size ??
      (typeof offer.companyMeta["team_size"] === "number"
        ? (offer.companyMeta["team_size"] as number)
        : null);
    const stageIdx = STAGE_ORDER.indexOf(model.company.stage);
    const maxIdx = Math.max(...target.company_stage.map((s) => STAGE_ORDER.indexOf(s)));
    const tooLate = stageIdx >= 0 && maxIdx >= 0 && stageIdx > maxIdx;
    const tooBig = teamSize !== null && teamSize > target.max_engineering_team;
    if (tooLate || tooBig) flag("company stage above target");
  }

  // 4. Preferred regions (location-preferred-regions D3): a fixed bonus, only for offers the
  // owner can take, never on a capped one.
  const capped = capReason !== null;
  const canTake = eligibility === "eligible" || eligibility === "sponsorship_available";
  const preferredRegion =
    capped || !canTake ? null : regionMatch(offer, prefs.location.preferred_regions);
  const regionBonus = preferredRegion ? prefs.location.preferred_bonus : 0;
  const overall = capped
    ? Math.min(base, ELIGIBILITY_CAP)
    : Math.max(0, Math.min(100, base - eligibilityPenalty + regionBonus));
  return {
    overall,
    modelOverall: model.overall,
    scoreClass: classify(overall, prefs.scoring.thresholds),
    redFlags: [...flags].map(([text, quote]) => ({ text, quote })),
    capped,
    regionBonus,
    preferredRegion: regionBonus ? preferredRegion : null,
    eligibility,
    capReason,
    eligibilityPenalty,
    market: marketOf(signals, homeCountryOf(prefs.owner.base_location)),
    evidence,
    baseOverall: base,
    criticalCoverage: coverage,
    weights,
  };
}
