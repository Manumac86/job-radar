// The owner's interview material (interview-story-bank D1): STAR stories, career answers and
// questions to ask, in data/profile/interview.yaml. The owner writes every word; Job Radar never
// generates, rewrites or shortens them.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse, stringify } from "yaml";
import { z } from "zod";
import { SHOW_FOR, STORY_THEMES } from "./themes";

export * from "./themes";

export const INTERVIEW_FILE = "interview.yaml";

const text = (max: number) =>
  z.string().trim().min(1, "Required").max(max, `At most ${max} characters`);

export const storySchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a kebab-case id, like migration-deadline")
    .max(60),
  title: text(120),
  themes: z.array(z.enum(STORY_THEMES)).min(1, "Pick at least one theme").max(4),
  situation: text(1500),
  task: text(1500),
  action: text(2500),
  result: text(1500),
  cv_line: z
    .string()
    .trim()
    .max(400)
    .nullish()
    .transform((v) => (v ? v : null)),
});
export type Story = z.output<typeof storySchema>;

export const careerAnswerSchema = z.object({
  question: text(300),
  answer: text(2500),
  show_for: z.enum(SHOW_FOR).default("all"),
});
export type CareerAnswer = z.output<typeof careerAnswerSchema>;

export interface InterviewBank {
  stories: Story[];
  careerAnswers: CareerAnswer[];
  questions: string[];
}

export const EMPTY_BANK: InterviewBank = { stories: [], careerAnswers: [], questions: [] };

export interface InterviewLoad {
  bank: InterviewBank;
  /** One line per skipped entry; a bad story never invalidates the others (D1). */
  errors: string[];
  /** Changes when any story changes ("" with no stories): suggestions go stale on it (D3). */
  hash: string;
}

function issues(prefix: string, e: z.ZodError): string {
  return e.issues
    .map((i) => `${prefix}${i.path.length ? `.${i.path.join(".")}` : ""}: ${i.message}`)
    .join("; ");
}

/** Parses the file's text: each story and answer is checked on its own. */
export function parseInterview(raw: string): InterviewLoad {
  let doc: unknown;
  try {
    doc = parse(raw) ?? {};
  } catch (e) {
    return { bank: EMPTY_BANK, errors: [`${INTERVIEW_FILE}: ${(e as Error).message}`], hash: "" };
  }
  const o = (doc && typeof doc === "object" ? doc : {}) as Record<string, unknown>;
  const errors: string[] = [];
  const stories: Story[] = [];
  const ids = new Set<string>();
  (Array.isArray(o["stories"]) ? o["stories"] : []).forEach((s, i) => {
    const r = storySchema.safeParse(s);
    if (!r.success) return void errors.push(issues(`stories[${i}]`, r.error));
    if (ids.has(r.data.id))
      return void errors.push(`stories[${i}].id: "${r.data.id}" is used by another story`);
    ids.add(r.data.id);
    stories.push(r.data);
  });
  const careerAnswers: CareerAnswer[] = [];
  (Array.isArray(o["career_answers"]) ? o["career_answers"] : []).forEach((a, i) => {
    const r = careerAnswerSchema.safeParse(a);
    if (r.success) careerAnswers.push(r.data);
    else errors.push(issues(`career_answers[${i}]`, r.error));
  });
  // A question is never shortened: one too long is reported and skipped, like a bad story.
  const questions: string[] = [];
  (Array.isArray(o["questions_to_ask"]) ? o["questions_to_ask"] : []).forEach((q, i) => {
    if (typeof q !== "string" || !q.trim()) return;
    if (q.trim().length > 300)
      return void errors.push(`questions_to_ask[${i}]: At most 300 characters`);
    questions.push(q.trim());
  });
  return { bank: { stories, careerAnswers, questions }, errors, hash: bankHash(stories) };
}

export function bankHash(stories: readonly Story[]): string {
  if (!stories.length) return "";
  return createHash("sha256").update(JSON.stringify(stories)).digest("hex").slice(0, 16);
}

/** The interview file of a profile folder; a missing file is an empty bank. */
export function loadInterview(dir: string): InterviewLoad & { text: string } {
  const file = join(/*turbopackIgnore: true*/ dir, INTERVIEW_FILE);
  if (!existsSync(file)) return { bank: EMPTY_BANK, errors: [], hash: "", text: "" };
  const raw = readFileSync(file, "utf8");
  return { ...parseInterview(raw), text: raw };
}

/** The YAML for a bank, in the file's field names. */
export function interviewYaml(bank: InterviewBank): string {
  return stringify(
    {
      stories: bank.stories.map((s) => ({ ...s, cv_line: s.cv_line ?? undefined })),
      career_answers: bank.careerAnswers,
      questions_to_ask: bank.questions,
    },
    { lineWidth: 0 },
  );
}

/** Saves the text only when every entry is valid, so a save never drops a story. */
export function saveInterviewText(
  dir: string,
  raw: string,
): { ok: true; load: InterviewLoad } | { ok: false; errors: string[] } {
  const load = parseInterview(raw);
  if (load.errors.length) return { ok: false, errors: load.errors };
  writeFileSync(join(/*turbopackIgnore: true*/ dir, INTERVIEW_FILE), raw);
  return { ok: true, load };
}
