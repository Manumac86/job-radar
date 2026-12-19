// CV checks (cv-checks D2, D3, D5): one drafting call suggests a question for each bullet with no
// measurable result and lists contradictions with the master CV and the stories. Code guards the
// output: no figure is ever proposed, and a contradiction needs both quotes found word for word.
import { z } from "zod";
import type { Story } from "../interview/bank";
import { LlmCapReachedError } from "../llm/errors";
import { callStructured, type StructuredDeps } from "../llm/structured";
import { bulletsWithoutResult } from "../profile/cv-check";
import { quoteIn } from "../text/quote";

export const CV_CHECK_FIELDS = ["title", "dates", "stack", "language"] as const;
export type CvCheckField = (typeof CV_CHECK_FIELDS)[number];

export const CV_CHECK_FIELD_LABELS: Record<CvCheckField, string> = {
  title: "Job title",
  dates: "Dates",
  stack: "Stack",
  language: "Language level",
};

/** Number words: a question that uses one proposes a figure, like a digit does (D3). */
const NUMBER_WORDS =
  /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?|dozens?|half|double|doubled|twice|triple|tripled|percent|k)\b/i;

/** True when a suggested question contains a figure, in digits or in words. */
export function proposesFigure(text: string): boolean {
  return /\d/.test(text) || NUMBER_WORDS.test(text);
}

/** Shown instead of a suggestion that contained a number (D3). */
export const FALLBACK_QUESTION = "Ask yourself which result this work had";

export interface CvCheckBullet {
  text: string;
  /** Null when the model was not asked (budget reached) or gave none. */
  question: string | null;
}

export interface CvContradiction {
  field: CvCheckField;
  /** Words of the checked CV, found verbatim in it. */
  quote: string;
  /** Words of the other side, found verbatim in it. */
  otherQuote: string;
  /** "Master CV" or "Story: <title>". */
  source: string;
  note: string;
}

export interface CvCheckResult {
  bullets: CvCheckBullet[];
  contradictions: CvContradiction[];
  /** True when there were no stories to compare with. */
  storyBankEmpty: boolean;
  /** "budget": the daily budget was used up, so only the deterministic list is shown (D5). */
  skipped: "budget" | null;
  model: string | null;
}

export interface CvCheckInput {
  /** "master" or a variant id. */
  documentId: string;
  /** The text being checked. */
  text: string;
  /** The master CV; not compared when the master itself is checked. */
  master: string;
  stories: readonly Story[];
  model: string;
}

const schema = z.object({
  questions: z
    .array(z.object({ bullet: z.number().int().min(0), question: z.string().max(300) }))
    .max(60),
  contradictions: z
    .array(
      z.object({
        field: z.string().max(40),
        cv_quote: z.string().max(400),
        other_quote: z.string().max(400),
        source: z.string().max(80),
        note: z.string().max(300),
      }),
    )
    .max(20),
});

const storyText = (s: Story) => [s.title, s.situation, s.result, s.cv_line ?? ""].join("\n");

function system(): string {
  return [
    "You review a candidate's own CV. You never rewrite it and never propose a figure.",
    "1. For each numbered bullet, write one short question that would help the candidate recall the measurable result of that work (how many people, how much time or money, how often). The question must not contain any number or suggest one.",
    "2. Compare the checked CV with the other documents given and list contradictions only in: title (job titles), dates (role dates), stack (technologies used for the same work), language (spoken-language levels).",
    'For each contradiction give field, cv_quote (words copied exactly from the checked CV), other_quote (words copied exactly from the other document), source ("master" or the story id exactly as given) and a short note. Copy quotes character for character; do not paraphrase. Return an empty list when nothing contradicts.',
  ].join("\n");
}

function prompt(input: CvCheckInput, bullets: string[]): string {
  const isMaster = input.documentId === "master";
  const parts = [
    "Bullets with no measurable result (numbered from 0):",
    bullets.length ? bullets.map((b, i) => `${i}. ${b}`).join("\n") : "(none)",
    "",
    `Checked CV (${isMaster ? "the master CV" : "a CV variant"}):`,
    input.text.slice(0, 20_000),
  ];
  if (!isMaster) parts.push("", 'Master CV (source "master"):', input.master.slice(0, 20_000));
  if (input.stories.length) {
    parts.push(
      "",
      "Interview stories (source: the story id):",
      input.stories
        .map(
          (s) =>
            `- id: ${s.id}\n  title: ${s.title}\n  situation: ${s.situation}\n  result: ${s.result}${s.cv_line ? `\n  cv_line: ${s.cv_line}` : ""}`,
        )
        .join("\n"),
    );
  }
  parts.push("", "Return the cv_check object.");
  return parts.join("\n");
}

/**
 * Runs a check: the bullets come from code (D1); one drafting call, counted in the drafts cap,
 * adds the questions and the contradictions (D2), guarded in code (D3). When the cap is reached
 * the deterministic list is returned alone (D5). No call is made when there is nothing to ask.
 */
export async function checkCv(deps: StructuredDeps, input: CvCheckInput): Promise<CvCheckResult> {
  const texts = bulletsWithoutResult(input.text);
  const isMaster = input.documentId === "master";
  const result: CvCheckResult = {
    bullets: texts.map((text) => ({ text, question: null })),
    contradictions: [],
    storyBankEmpty: input.stories.length === 0,
    skipped: null,
    model: null,
  };
  const hasOther = !isMaster || input.stories.length > 0;
  if (!texts.length && !hasOther) return result;
  let value: z.output<typeof schema>;
  try {
    const res = await callStructured(deps, {
      kind: "drafting",
      model: input.model,
      system: system(),
      prompt: prompt(input, texts),
      schema,
      schemaName: "cv_check",
    });
    value = res.value;
    result.model = res.model;
  } catch (err) {
    if (err instanceof LlmCapReachedError) return { ...result, skipped: "budget" };
    throw err;
  }
  for (const q of value.questions) {
    const bullet = result.bullets[q.bullet];
    if (!bullet || bullet.question !== null) continue;
    const text = q.question.trim();
    bullet.question = !text || proposesFigure(text) ? FALLBACK_QUESTION : text;
  }
  // A bullet the model skipped still gets the fallback, so every listed bullet has a question.
  for (const b of result.bullets) b.question ??= FALLBACK_QUESTION;
  const stories = new Map(input.stories.map((s) => [s.id, s]));
  const seen = new Set<string>();
  for (const c of value.contradictions) {
    if (!(CV_CHECK_FIELDS as readonly string[]).includes(c.field)) continue;
    const source = c.source.trim();
    // "master" always means the master CV when a variant is checked, even if a story has that id.
    const fromMaster = source === "master" && !isMaster;
    const story = fromMaster ? undefined : stories.get(source);
    const other = fromMaster ? input.master : story ? storyText(story) : null;
    if (other === null) continue;
    if (!quoteIn(c.cv_quote, input.text) || !quoteIn(c.other_quote, other)) continue;
    const key = `${c.field}|${c.cv_quote}|${c.other_quote}|${source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.contradictions.push({
      field: c.field as CvCheckField,
      quote: c.cv_quote.trim(),
      otherQuote: c.other_quote.trim(),
      source: story ? `Story: ${story.title}` : "Master CV",
      note: c.note.trim(),
    });
  }
  return result;
}
