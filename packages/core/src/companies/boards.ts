/**
 * A careers URL that names a known public board (ats-target-companies D3): the ATS and the
 * board slug, or null. No network call; the URL alone carries the answer in the common cases.
 */
export type BoardAts = "greenhouse" | "lever" | "ashby" | "workable";

const PATTERNS: [BoardAts, RegExp][] = [
  ["greenhouse", /^(?:job-)?boards(?:-api)?\.greenhouse\.io$/i],
  // EU-hosted Lever boards (jobs.eu.lever.co) use another API host; not read yet, so not matched.
  ["lever", /^jobs\.lever\.co$/i],
  ["ashby", /^jobs\.ashbyhq\.com$/i],
  ["workable", /^apply\.workable\.com$/i],
];

export function boardFromCareersUrl(raw: string): { ats: BoardAts; slug: string } | null {
  let url: URL;
  try {
    url = new URL(raw.trim().match(/^https?:\/\//i) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const first = url.pathname.split("/").filter(Boolean)[0];
  // <slug>.workable.com
  const sub = /^([a-z0-9-]+)\.workable\.com$/i.exec(host);
  if (sub && sub[1] && !["apply", "www", "jobs"].includes(sub[1].toLowerCase()))
    return { ats: "workable", slug: sub[1].toLowerCase() };
  for (const [ats, re] of PATTERNS) {
    if (!re.test(host)) continue;
    // boards-api.greenhouse.io/v1/boards/<slug>/jobs; boards.greenhouse.io/embed/job_board?for=<slug>
    const slug =
      first === "v1"
        ? url.pathname.split("/")[3]
        : first === "embed"
          ? (url.searchParams.get("for") ?? undefined)
          : first;
    // A single job link (apply.workable.com/j/<code>) names no board.
    if (ats === "workable" && slug === "j") return null;
    return slug && /^[a-z0-9._-]+$/i.test(slug) ? { ats, slug } : null;
  }
  return null;
}
