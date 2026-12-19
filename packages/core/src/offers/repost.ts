// Repost suggestions (conversations-and-reposts D3): two titles at one company that share most of
// their words. No model; the owner decides.
import { normalizeTitle } from "./normalize";

const STOP = new Set([
  "and",
  "of",
  "the",
  "for",
  "with",
  "a",
  "an",
  "to",
  "in",
  "de",
  "del",
  "y",
  "en",
  "la",
  "el",
]);

function words(title: string): Set<string> {
  return new Set(
    normalizeTitle(title)
      .split(" ")
      .filter((w) => w && !STOP.has(w)),
  );
}

/** Shared words over the words of the shorter title (0 to 1). */
export function titleSimilarity(a: string, b: string): number {
  const wa = words(a);
  const wb = words(b);
  if (!wa.size || !wb.size) return 0;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared / Math.min(wa.size, wb.size);
}

/** Same role, by title: at least two shared words and 80% of the shorter title. */
export function likelySameRole(a: string, b: string): boolean {
  const wa = words(a);
  const wb = words(b);
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared >= 2 && titleSimilarity(a, b) >= 0.8;
}
