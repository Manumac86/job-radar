/**
 * Quote checks shared by every piece of generated text that cites the offer or the CV
 * (cited-generated-text D2): curly quotes become straight, whitespace collapses, case folds.
 * No model is called; a quote is either found in its source or it is not.
 */
export const foldText = (s: string): string =>
  s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();

/** The quote without surrounding quotation marks. */
export const unquote = (q: string): string => q.trim().replace(/^["'“”]+|["'“”]+$/g, "");

/**
 * True when the quote appears in the source after folding, and is at least `minLength`
 * characters once folded (shorter quotes prove nothing).
 */
export function quoteIn(quote: string | null | undefined, source: string, minLength = 3): boolean {
  if (!quote) return false;
  const q = foldText(unquote(quote));
  return q.length >= minLength && foldText(source).includes(q);
}
