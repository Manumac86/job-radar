import { suggestKind, type PersonKindChoice } from "./kinds";

/**
 * People pasted for a company (company-people-outreach D2): "Name — Role", "Name, Role",
 * "Name | Role", "Name<TAB>Role", or a name line followed by its headline line. No model and no
 * network call: the text stays on the Mac.
 */
export interface PastedPerson {
  name: string;
  role: string | null;
  kind: PersonKindChoice | null;
}

const SEPARATOR = /\t|\s+[—–]\s+|\s*—\s*|\s+-\s+|\s*\|\s*|,\s+/;

/** A line that reads like a person's name: two to five capitalised words, no digits. */
function looksLikeName(line: string): boolean {
  if (/\d|@|https?:/i.test(line)) return false;
  const words = line.split(/\s+/);
  return (
    words.length >= 1 && words.length <= 5 && words.every((w) => /^[\p{Lu}][\p{L}'.-]*$/u.test(w))
  );
}

/** Words that make a line a job title, not a name (review of A-0060: Title Case headlines). */
const ROLE_WORDS =
  /\b(?:cto|ceo|coo|cpo|cfo|vp|svp|evp|chief|head|director|manager|lead|leader|founder|co-?founder|engineer|engineering|developer|programmer|architect|sre|devops|recruit(?:er|ing|ment)?|talent|sourcer|designer|product|scientist|analyst|officer|president|partner|consultant|specialist|intern|principal|staff|senior|junior|owner|people|hr|operations|marketing|sales|at)\b/i;

export function looksLikeRole(line: string): boolean {
  return ROLE_WORDS.test(line);
}

export function normalizePersonName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function parsePeopleLines(text: string): PastedPerson[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, ""))
    // Profile pages add noise lines such as "· 2nd" or "Connect"; drop the bare ones.
    .filter((l) => l && !/^(?:·\s*)?(?:1st|2nd|3rd\+?|connect|follow|message)$/i.test(l));
  const out: PastedPerson[] = [];
  const seen = new Set<string>();
  const push = (name: string, role: string | null) => {
    const clean = name.replace(/\s*\(.*?\)\s*$/, "").trim();
    const key = normalizePersonName(clean);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const r = role?.trim() || null;
    out.push({ name: clean, role: r, kind: suggestKind(r) });
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const parts = line.split(SEPARATOR);
    if (parts.length > 1 && parts[0]?.trim()) {
      push(parts[0], parts.slice(1).join(", "));
      continue;
    }
    // A name line followed by its headline: the next line reads as a job title, or plainly not
    // as a name. "Jane Roe" then "CTO" is one person; "Jane Roe" then "John Doe" are two.
    const next = lines[i + 1];
    if (
      looksLikeName(line) &&
      !looksLikeRole(line) &&
      next &&
      !SEPARATOR.test(next) &&
      (looksLikeRole(next) || !looksLikeName(next))
    ) {
      push(line, next);
      i++;
      continue;
    }
    push(line, null);
  }
  return out;
}

/** "Staff Engineer at Contoso", pasted for Contoso, keeps "Staff Engineer" (gate 5 follow-up). */
export function roleWithoutCompany(role: string | null, company: string): string | null {
  if (!role || !company.trim()) return role;
  const lower = role.toLowerCase();
  for (const sep of [" at ", " @ ", " en "]) {
    const tail = `${sep}${company.trim().toLowerCase()}`;
    if (lower.endsWith(tail)) return role.slice(0, -tail.length).trim() || role;
  }
  return role;
}
