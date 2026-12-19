// Eligibility status, market and evidence (work-eligibility D2–D4). Pure and deterministic:
// the model's signals are facts, and these rules decide what they mean for the owner.
import { foldText, quoteIn, unquote } from "../text/quote";
import { canonicalPlace, countryOf, isEuEeaState, rightToWorkCovers } from "./places";
import type { EligibilitySignals } from "./schema";

export const ELIGIBILITY_STATUSES = [
  "eligible",
  "sponsorship_available",
  "likely_not_eligible",
  "not_eligible",
] as const;
export type EligibilityStatus = (typeof ELIGIBILITY_STATUSES)[number];

export const ELIGIBILITY_LABELS: Record<EligibilityStatus, string> = {
  eligible: "Eligible",
  sponsorship_available: "Sponsorship available",
  likely_not_eligible: "Likely not eligible",
  not_eligible: "Not eligible",
};

export const MARKETS = [
  "home",
  "uk",
  "us_canada",
  "rest_of_europe",
  "worldwide",
  "other",
  "unknown",
] as const;
export type Market = (typeof MARKETS)[number];

/** Market labels; "home" is replaced by the owner's home country when it is known. */
export function marketLabel(market: Market, homeCountry?: string | null): string {
  const labels: Record<Market, string> = {
    home: homeCountry ? `Home (${homeCountry})` : "Home country",
    uk: "UK",
    us_canada: "US/Canada",
    rest_of_europe: "Rest of Europe",
    worldwide: "Worldwide",
    other: "Other",
    unknown: "Unknown",
  };
  return labels[market];
}

/** Signals for an offer the model said nothing about; used by fakes and tests. */
export const NO_ELIGIBILITY_SIGNALS: EligibilitySignals = {
  restricted_to: [],
  sponsorship: "not_stated",
  relocation_support: false,
  remote_scope: "not_stated",
  remote_regions: [],
  office_first: false,
  job_countries: [],
  evidence: [],
};

/** Keeps only quotes that appear in the offer text, after whitespace and case folding (D2). */
export function quotedEvidence(evidence: readonly string[], offerText: string): string[] {
  const seen = new Set<string>();
  return evidence.map(unquote).filter((q) => {
    const f = foldText(q);
    if (seen.has(f) || !quoteIn(q, offerText, 8)) return false;
    seen.add(f);
    return true;
  });
}

const SPONSOR_REFUSED =
  /\b(no|not offer(ing)?|without|unable to (offer|provide)|cannot (offer|provide)) (visa |work visa )?sponsorship\b|\b(unable|not able|cannot|can't|do not|don't|does not|will not|won't) (to )?(provide )?sponsor\b|\bsponsorship (is )?not (available|offered|provided|possible)\b/i;
const SPONSOR_OFFERED =
  /\bwill sponsor\b|\b(visa )?sponsorship (is )?(available|offered|provided|possible)\b|\bwe (can |do )?sponsor (work )?visas?\b|\boffer(s|ing)? (visa|work visa) sponsorship\b|\bsponsor(ship)? (for|of) (a |your )?(work )?visas?\b/i;
const RELOCATION =
  /\brelocation (support|assistance|package|bonus|budget|help)\b|\b(support|assist|help) (with |you with )?(your )?relocation\b|\brelocation (is )?(available|offered|provided|covered)\b/i;

/** A sentence that denies what it mentions: "no", "not", "cannot", "unable", "without"... */
const NEGATION =
  /\b(no|not|cannot|can't|unable|without|don't|doesn't|won't|never|neither|nor)\b|n't\b/i;

/**
 * Sponsorship and relocation stated in the offer text, the backstop for the model (D2).
 * Read per sentence: a relocation sentence with a negation ("No relocation package.",
 * "We cannot offer visa sponsorship or relocation support.") counts as refused.
 */
export function statedSponsorship(text: string): {
  sponsorship: EligibilitySignals["sponsorship"];
  relocation: "offered" | "refused" | "not_stated";
} {
  const sponsorship = SPONSOR_REFUSED.test(text)
    ? "refused"
    : SPONSOR_OFFERED.test(text)
      ? "offered"
      : "not_stated";
  const sentences = text.split(/(?<=[.!?;])\s+|\n+/).filter((x) => /relocat/i.test(x));
  const relocation = sentences.some((x) => NEGATION.test(x))
    ? "refused"
    : sentences.some((x) => RELOCATION.test(x))
      ? "offered"
      : "not_stated";
  return { sponsorship, relocation };
}

/** Countries of the job, resolved to canonical names; unknown names are kept as given. */
function jobCountries(signals: EligibilitySignals): string[] {
  return [
    ...new Set(
      signals.job_countries
        .map((c) => countryOf(c) ?? canonicalPlace(c))
        .filter((c) => c && c !== "EU/EEA"),
    ),
  ];
}

/** The market of one country, given the owner's home country. */
function countryMarket(country: string, homeCountry: string | null): Market {
  if (homeCountry && country === homeCountry) return "home";
  if (country === "UK") return "uk";
  if (country === "US" || country === "Canada") return "us_canada";
  if (country === "Switzerland" || isEuEeaState(country)) return "rest_of_europe";
  return "other";
}

/**
 * The market of an offer (D4): from the job's countries, or its remote scope when it names
 * none. The home country is the country of the owner's base location.
 */
export function marketOf(
  signals: Pick<EligibilitySignals, "job_countries" | "remote_scope" | "remote_regions">,
  homeCountry: string | null,
): Market {
  const countries = jobCountries({ ...NO_ELIGIBILITY_SIGNALS, ...signals });
  if (countries.length) {
    const markets = countries.map((c) => countryMarket(c, homeCountry));
    return markets.includes("home") ? "home" : (markets[0] ?? "unknown");
  }
  if (signals.remote_scope === "worldwide") return "worldwide";
  if (signals.remote_regions.some((r) => canonicalPlace(r) === "EU/EEA")) return "rest_of_europe";
  return "unknown";
}

/** The owner's home country, from the last part of their base location. */
export function homeCountryOf(baseLocation: string): string | null {
  return countryOf(baseLocation);
}

export interface LikelyIneligible {
  /** The place for the red flag "Likely <place> only". */
  place: string;
}

/**
 * The likely-ineligible condition (D3 step 3): every job country lies outside the owner's
 * right to work, the remote scope opens no region the owner covers, and it is not worldwide.
 * Sponsorship and relocation are judged by the caller.
 */
export function likelyIneligible(
  signals: EligibilitySignals,
  rightToWork: readonly string[],
): LikelyIneligible | null {
  if (signals.remote_scope === "worldwide") return null;
  const countries = jobCountries(signals);
  if (!countries.length) return null;
  if (countries.some((c) => rightToWorkCovers(c, rightToWork))) return null;
  if (signals.remote_regions.some((r) => rightToWorkCovers(r, rightToWork))) return null;
  const markets = new Set(countries.map((c) => countryMarket(c, null)));
  const place =
    markets.size === 1 && markets.has("us_canada")
      ? "US/Canada"
      : markets.size === 1 && markets.has("uk")
        ? "UK"
        : countries.slice(0, 2).join("/");
  return { place };
}
