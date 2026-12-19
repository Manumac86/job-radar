// CV checks, the part that needs no model (cv-checks D1, D4): which experience bullets state no
// measurable result, and the hash of the inputs a stored check was made from.
import { createHash } from "node:crypto";
import type { Story } from "../interview/bank";

/** Words that state a measurable result without a digit (D1); a short, fixed list. */
export const COUNT_WORDS = [
  "half",
  "double",
  "doubled",
  "twice",
  "triple",
  "tripled",
  "zero",
  "every",
] as const;

const COUNT_WORD = new RegExp(`\\b(?:${COUNT_WORDS.join("|")})\\b`, "i");
/** A digit, a percentage or a currency sign. */
const FIGURE = /[\d%$€£¥₹]/;

/** True when the text states a measurable result: a digit, %, currency sign or count word. */
export function hasMeasurableResult(text: string): boolean {
  return FIGURE.test(text) || COUNT_WORD.test(text);
}

const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const BOLD_ROLE = /^\s*(?:\*\*|__)\S/;
const BULLET = /^\s*(?:[-*+]|\d+[.)])\s+(.+?)\s*$/;
/** A line that continues the bullet above it: indented, not blank, not a bullet. */
const CONTINUATION = /^\s+\S/;
const EXPERIENCE = /experience|employment|work history|career|positions/i;
/** Sections whose lists are not experience entries, whatever their layout. */
const NOT_EXPERIENCE =
  /skill|education|language|certif|interest|award|publication|tool|stack|tech|course|summary|profile|about|contact|reference|hobb/i;

/**
 * The bullets of the experience entries that state no measurable result, in order (D1): a list
 * item (`-`, `*`, `+` or numbered, with its wrapped lines) after a role line, until the next
 * section heading. A role line is a bold line, a `###` heading, or any heading one level below
 * an Experience heading (so `# Experience` with `## Company` works too). Sections such as Skills
 * or Education are ignored; a heading that names experience is never skipped.
 */
export function bulletsWithoutResult(cv: string): string[] {
  const out: string[] = [];
  let inRole = false;
  let skipSection = false;
  let experienceLevel: number | null = null;
  let current: string | null = null;
  const flush = () => {
    if (current !== null && !hasMeasurableResult(current)) out.push(current);
    current = null;
  };
  for (const line of cv.split(/\r?\n/)) {
    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      const level = (heading[1] ?? "").length;
      const text = heading[2] ?? "";
      if (EXPERIENCE.test(text)) {
        experienceLevel = level;
        skipSection = false;
        inRole = false;
      } else if (experienceLevel !== null && level > experienceLevel) {
        inRole = true;
      } else if (level <= 2) {
        experienceLevel = null;
        skipSection = NOT_EXPERIENCE.test(text);
        inRole = false;
      } else {
        inRole = !skipSection;
      }
      continue;
    }
    if (skipSection) continue;
    const bullet = BULLET.exec(line);
    if (bullet?.[1]) {
      flush();
      if (inRole) current = bullet[1];
      continue;
    }
    if (current !== null && CONTINUATION.test(line)) {
      current = `${current} ${line.trim()}`;
      continue;
    }
    flush();
    if (BOLD_ROLE.test(line)) inRole = true;
  }
  flush();
  return out;
}

/**
 * The hash of what a check reads (D4): the checked CV, the master CV and the stories. A stored
 * result whose hash differs is out of date.
 */
export function cvCheckHash(checked: string, master: string, stories: readonly Story[]): string {
  return createHash("sha256")
    .update(JSON.stringify([checked, master, stories]))
    .digest("hex")
    .slice(0, 16);
}
