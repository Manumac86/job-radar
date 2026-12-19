import { describeCompensation, normalizeRedFlags } from "@job-radar/core";
import type { Offer, Score } from "@job-radar/db";

export function offerRate(o: Offer): string {
  if (o.rateUnknown) return "rate unknown";
  return describeCompensation({
    min: o.compMin,
    max: o.compMax,
    currency: o.compCurrency,
    period: o.compPeriod,
  });
}

export function firstSentence(text: string): string {
  const m = /^.*?[.!?](\s|$)/.exec(text.trim());
  return (m ? m[0] : text).trim().slice(0, 240);
}

const HOUR = 3_600_000;
/** fresh-offer-alert D1: an offer posted less than this long before scoring is fresh. */
export const FRESH_WINDOW_MS = 48 * HOUR;
/** D4: only these eligibility statuses can raise a fresh-offer alert. */
const FRESH_ELIGIBILITY = new Set(["eligible", "sponsorship_available"]);

/**
 * "Posted 20 h ago", or "Posted 3 d ago" from 48 hours on (fresh-offer-alert D3); null when the
 * source gave no posted date.
 */
export function postingAge(postedAt: Date | null, at: Date): string | null {
  if (!postedAt) return null;
  const ms = Math.max(0, at.getTime() - postedAt.getTime());
  if (ms < HOUR) return "Posted less than 1 h ago";
  if (ms < FRESH_WINDOW_MS) return `Posted ${Math.floor(ms / HOUR)} h ago`;
  return `Posted ${Math.floor(ms / (24 * HOUR))} d ago`;
}

/**
 * Fresh-offer alert conditions (notifications spec, "Fresh-offer alert"): eligible or with
 * sponsorship, possible or better, and a known posted date under 48 hours before the scoring
 * time (D1, D2, D4). Strong matches are left to the strong-match alert (D3).
 */
export function isFreshOffer(offer: Offer, score: Score, at: Date = score.createdAt): boolean {
  if (score.scoreClass !== "possible") return false;
  if (!score.eligibility || !FRESH_ELIGIBILITY.has(score.eligibility)) return false;
  if (!offer.postedAt) return false;
  return at.getTime() - offer.postedAt.getTime() < FRESH_WINDOW_MS;
}

function scoreLine(offer: Offer, score: Score, at: Date): string {
  return [`Score ${score.overall}`, offerRate(offer), postingAge(offer.postedAt, at)]
    .filter(Boolean)
    .join(" · ");
}

/** Strong-match notification: once per offer thanks to the dedupe key. */
export function strongMatchNotification(offer: Offer, score: Score, at: Date = score.createdAt) {
  return {
    kind: "strong_match" as const,
    title: `Strong match ${score.overall}: ${offer.title} at ${offer.companyName}`,
    body: [
      scoreLine(offer, score, at),
      firstSentence(score.rationale),
      score.redFlags.length
        ? `Red flags: ${normalizeRedFlags(score.redFlags)
            .slice(0, 3)
            .map((f) => f.text)
            .join("; ")}`
        : "",
    ]
      .filter(Boolean)
      .join("\n"),
    offerId: offer.id,
    dedupeKey: `strong_match:${offer.id}`,
  };
}

/** Fresh-offer notification: once per offer thanks to the dedupe key (fresh-offer-alert D1). */
export function freshOfferNotification(offer: Offer, score: Score, at: Date = score.createdAt) {
  return {
    kind: "fresh_offer" as const,
    title: `Fresh offer ${score.overall}: ${offer.title} at ${offer.companyName}`,
    body: [scoreLine(offer, score, at), firstSentence(score.rationale)].filter(Boolean).join("\n"),
    offerId: offer.id,
    dedupeKey: `fresh_offer:${offer.id}`,
  };
}
