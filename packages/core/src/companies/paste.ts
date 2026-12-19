/**
 * Pasted company lines (target-companies D7): a name, optionally followed by its website,
 * separated by a tab, a comma, " - " or plain space before the URL. No model is called.
 */
export interface PastedCompany {
  name: string;
  website: string | null;
}

/** A URL or a domain-shaped word (one dot or more) at the end of the line. */
const URL_RE = /(https?:\/\/\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?)\s*$/i;

/** One line: the name, and the website when the line ends with one. */
function parseLine(line: string): PastedCompany {
  const [first = "", ...rest] = line.split("\t");
  if (rest.length) return { name: first.trim(), website: rest.join(" ").trim() || null };
  const m = URL_RE.exec(line);
  if (m && m.index > 0)
    return {
      name: line
        .slice(0, m.index)
        .replace(/[\s,;|–—-]+$/, "")
        .trim(),
      website: (m[1] ?? "").trim() || null,
    };
  return { name: (line.split(/\s*[,;|]\s*|\s+[–—-]\s+/)[0] ?? "").trim(), website: null };
}

export function parseCompanyLines(text: string): PastedCompany[] {
  const out: PastedCompany[] = [];
  const seen = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    // A list marker ("- ", "* ", "1. ") is not part of the name.
    const line = raw.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, "");
    if (!line) continue;
    const parsed = parseLine(line);
    if (!parsed.name) continue;
    const website =
      parsed.website && !/^https?:\/\//i.test(parsed.website)
        ? `https://${parsed.website}`
        : parsed.website;
    const key = parsed.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: parsed.name, website });
  }
  return out;
}
