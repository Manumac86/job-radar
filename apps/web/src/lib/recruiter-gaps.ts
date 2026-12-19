// What a recruiter will miss (recruiter-lens-fit D6): when a CV variant gap repeats a must-have.

/** Same text, or one contains the other as whole words ("Go" never matches "Django"). */
const words = (t: string) =>
  t
    .toLowerCase()
    .split(/[^\p{L}\p{N}+#.]+/u)
    .filter(Boolean);
const containsWords = (outer: string[], inner: string[]) =>
  inner.length > 0 && outer.some((_, i) => inner.every((w, j) => outer[i + j] === w));
export const sameGap = (a: string, b: string) => {
  const [x, y] = [words(a), words(b)];
  return containsWords(x, y) || containsWords(y, x);
};

export interface RecruiterMiss {
  requirement: string;
  kind: "missing" | "partial" | "variant";
  evidence: string | null;
}

/**
 * What a recruiter will miss, in the order the offer page and the decision card show it: missing,
 * then partly met must-haves, then CV variant gaps not already listed.
 */
export function recruiterMisses(
  requirements: { requirement: string; status: string; evidence?: string | null }[],
  cvGaps: string[] | null | undefined,
): RecruiterMiss[] {
  const gaps: RecruiterMiss[] = (["missing", "partial"] as const).flatMap((kind) =>
    requirements
      .filter((i) => i.status === kind)
      .map((i) => ({ requirement: i.requirement, kind, evidence: i.evidence ?? null })),
  );
  const variants: RecruiterMiss[] = (cvGaps ?? [])
    .filter((g) => !gaps.some((i) => sameGap(i.requirement, g)))
    .map((g) => ({ requirement: g, kind: "variant", evidence: null }));
  return [...gaps, ...variants];
}
