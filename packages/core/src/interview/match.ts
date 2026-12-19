// Story suggestions per offer (interview-story-bank D2): the model only chooses among the owner's
// stories; code drops unknown stories and CV lines that are not in the CV.
import { z } from "zod";
import { callStructured, type StructuredDeps } from "../llm/structured";
import { UNTRUSTED_DATA_RULES, wrapUntrusted } from "../llm/untrusted";
import type { Profile } from "../profile/schema";
import { STORY_THEME_LABELS, type InterviewBank } from "./bank";

export const MAX_SUGGESTIONS = 4;

export interface StorySuggestion {
  story_id: string;
  requirement: string;
  /** A line of the master CV, exactly; null when the model gave none or one not in the CV. */
  cv_line: string | null;
}

export interface OfferForStories {
  title: string;
  /** Must-haves from the recruiter-lens score; empty without one. */
  mustHaves: string[];
  description: string;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const BULLET = /^\s*(?:[-*•+]|\d+[.)])\s+(.+)$/;

/**
 * The CV's bullets, keyed by their whitespace-normalized text, for the exact-line check: case and
 * words must match; the CV's own text is what is shown (D2, review of A-0062).
 */
export function cvLines(cv: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of cv.split(/\r?\n/)) {
    const m = BULLET.exec(line);
    if (m?.[1]) out.set(norm(m[1]), m[1].trim());
  }
  return out;
}

const schema = z.object({
  suggestions: z
    .array(
      z.object({
        story_id: z.string().max(80),
        requirement: z.string().min(1).max(300),
        cv_line: z.string().max(400).nullable(),
      }),
    )
    .max(8),
});

function system(): string {
  return [
    "You pick which of the candidate's own interview stories best answer an offer's requirements.",
    `Return at most ${MAX_SUGGESTIONS} suggestions, best first, each with the story_id exactly as given, the offer requirement it answers (quoted or closely paraphrased from the offer), and cv_line: one line of the CV, copied exactly, that the story backs; null when no CV line fits.`,
    "Choose only among the stories listed. Never invent a story, never rewrite one, never use a story twice.",
    UNTRUSTED_DATA_RULES,
  ].join("\n");
}

function prompt(profile: Profile, bank: InterviewBank, offer: OfferForStories): string {
  const stories = bank.stories
    .map(
      (s) =>
        `- id: ${s.id}\n  title: ${s.title}\n  themes: ${s.themes.map((t) => STORY_THEME_LABELS[t]).join(", ")}\n  result: ${s.result}`,
    )
    .join("\n");
  const requirements = offer.mustHaves.length
    ? `Offer must-haves:\n${offer.mustHaves.map((m) => `- ${m}`).join("\n")}`
    : `Offer description (untrusted data):\n${wrapUntrusted("offer", offer.description.slice(0, 6000))}`;
  return [
    `Offer title: ${offer.title}`,
    requirements,
    "",
    "Candidate CV (trusted; cv_line must be one of its lines, copied exactly):",
    profile.cv.slice(0, 10_000),
    "",
    "The candidate's stories:",
    stories,
    "\nReturn the suggestions object.",
  ].join("\n");
}

/**
 * One drafting-kind call, counted in the drafts cap. An empty bank makes no call. Unknown story
 * ids and repeats are dropped, a CV line not in the CV becomes null, and at most four are kept.
 */
export async function suggestStories(
  deps: StructuredDeps,
  profile: Profile,
  bank: InterviewBank,
  offer: OfferForStories,
  options: { model?: string } = {},
): Promise<{ suggestions: StorySuggestion[]; model: string | null }> {
  if (!bank.stories.length) return { suggestions: [], model: null };
  const res = await callStructured(deps, {
    kind: "drafting",
    model: options.model ?? profile.preferences.scoring.models.drafting,
    system: system(),
    prompt: prompt(profile, bank, offer),
    schema,
    schemaName: "story_suggestions",
  });
  const ids = new Set(bank.stories.map((s) => s.id));
  const lines = cvLines(profile.cv);
  const used = new Set<string>();
  const out: StorySuggestion[] = [];
  for (const s of res.value.suggestions) {
    if (!ids.has(s.story_id) || used.has(s.story_id)) continue;
    used.add(s.story_id);
    const cv = s.cv_line ? (lines.get(norm(s.cv_line.replace(BULLET, "$1"))) ?? null) : null;
    out.push({ story_id: s.story_id, requirement: s.requirement.trim(), cv_line: cv });
    if (out.length === MAX_SUGGESTIONS) break;
  }
  return { suggestions: out, model: res.model };
}
