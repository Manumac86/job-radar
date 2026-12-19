// Sourced reasons and red flags (cited-generated-text D2, D3). Pure and deterministic: a quote
// is kept only if it is found in its source; a reason without one stays, marked "no source".
import { quoteIn } from "../text/quote";
import type { ModelScore, RedFlag, ScoreReason } from "./schema";

/** Shortest quote that counts as evidence, after folding. */
const MIN_QUOTE = 8;

/** Keeps each reason's quote only when it appears in its source; otherwise quote becomes null. */
export function checkReasonQuotes(
  reasons: readonly ScoreReason[],
  offerText: string,
  cv: string,
): ScoreReason[] {
  return reasons.map((r) => {
    const source = r.source === "cv" ? cv : offerText;
    return quoteIn(r.quote, source, MIN_QUOTE) ? r : { ...r, quote: null };
  });
}

/** Keeps each red flag's quote only when it appears in the offer text. */
export function checkRedFlagQuotes(flags: readonly RedFlag[], offerText: string): RedFlag[] {
  return flags.map((f) => (quoteIn(f.quote, offerText, MIN_QUOTE) ? f : { ...f, quote: null }));
}

/** The model's score with every reason and red-flag quote checked against its source. */
export function withCheckedQuotes(score: ModelScore, offerText: string, cv: string): ModelScore {
  return {
    ...score,
    reasons: checkReasonQuotes(score.reasons, offerText, cv),
    red_flags: checkRedFlagQuotes(score.red_flags, offerText),
  };
}

/**
 * Red flags as stored: version 4 scores keep `{ text, quote }`, older ones plain strings. Both
 * read as `{ text, quote }` (D3).
 */
export function normalizeRedFlags(raw: unknown): RedFlag[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((f): RedFlag[] => {
    if (typeof f === "string") return f.trim() ? [{ text: f.trim(), quote: null }] : [];
    if (f && typeof f === "object" && typeof (f as RedFlag).text === "string") {
      const quote = (f as RedFlag).quote;
      return [{ text: (f as RedFlag).text, quote: typeof quote === "string" ? quote : null }];
    }
    return [];
  });
}
