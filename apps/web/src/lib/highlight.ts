/**
 * Splits the offer's original text around the must-haves the score found (redesign D3), so the
 * page can mark them without rewriting the text. Matching ignores case; overlapping and
 * repeated phrases are marked once each where they occur.
 */
export function highlightSegments(
  text: string,
  phrases: readonly string[],
): { text: string; mark: boolean }[] {
  const lower = text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const p of phrases) {
    const q = p.trim().toLowerCase();
    if (q.length < 3) continue;
    for (let at = lower.indexOf(q); at !== -1; at = lower.indexOf(q, at + q.length))
      ranges.push([at, at + q.length]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  const out: { text: string; mark: boolean }[] = [];
  let pos = 0;
  for (const [a, b] of merged) {
    if (a > pos) out.push({ text: text.slice(pos, a), mark: false });
    out.push({ text: text.slice(a, b), mark: true });
    pos = b;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), mark: false });
  return out;
}
