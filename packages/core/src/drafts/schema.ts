import { z } from "zod";

export const DEFAULT_MAX_WORDS = 180;
/** Screening answers: at most three sentences, unless the instruction asks for more (D4). */
export const SHORT_ANSWER_CHARS = 600;
export const LONG_ANSWER_CHARS = 1500;
/** Most claims listed per draft (cited-generated-text D4). */
export const MAX_CLAIMS = 8;

/** A claim the draft makes about the owner, with the CV line behind it (D4). */
export const draftClaimSchema = z
  .object({
    claim: z.string().min(3).max(160).describe("A claim about the owner the message makes"),
    cv_line: z
      .string()
      .max(200)
      .nullable()
      .describe("The CV words, copied exactly, that back the claim; null if none"),
  })
  .strict();
export type DraftClaim = z.infer<typeof draftClaimSchema>;

/** True when a regenerate instruction asks for longer or more detailed answers (D4). */
export function asksForLonger(instruction: string | null | undefined): boolean {
  const text = instruction ?? "";
  // "less detailed", "no need to elaborate", "sin detalle": a request for shorter, not longer.
  if (
    /\b(less|no need|not|don't|do not|without|sin|menos|no)\b[^.]{0,30}(detail|elaborat|expand|long|largo|detall)/i.test(
      text,
    )
  )
    return false;
  return /\b(longer|more detail|detailed|expand|elaborate|ampliar|amplía)\b|más (largo|larga|detalle)|detallad[ao]s?/i.test(
    text,
  );
}

/** The draft schema, with screening answers capped at 600 or 1,500 characters (D4). */
export function draftSchemaFor(answerChars: number) {
  return z
    .object({
      message: z.string().min(40).max(2500).describe("Cover message or proposal, plain text"),
      screening_answers: z
        .array(
          z.object({ question: z.string().max(400), answer: z.string().max(answerChars) }).strict(),
        )
        .max(10)
        .describe(
          "Answers to screening questions found in the offer, at most three sentences each; empty if none",
        ),
      suggested_rate: z
        .object({
          amount: z.number().positive(),
          currency: z.string().regex(/^[A-Z]{3}$/),
          period: z.enum(["hour", "day", "month", "year", "project"]),
          reasoning: z.string().max(400),
        })
        .strict()
        .nullable(),
      verify_before_sending: z
        .array(z.string().max(300))
        .max(15)
        .describe("Claims or placeholders the owner must check before sending"),
      company_facts_used: z
        .array(z.object({ fact: z.string().max(200), source: z.string().max(2000) }).strict())
        .max(8)
        .default([])
        .describe(
          "Company profile facts the message mentions, each with its source URL; empty if none",
        ),
      claims: z
        .array(draftClaimSchema)
        .max(MAX_CLAIMS)
        .default([])
        .describe("Each claim the message makes about the owner, with the CV words behind it"),
    })
    .strict();
}

/** The default draft schema: short screening answers. */
export const modelDraftSchema = draftSchemaFor(SHORT_ANSWER_CHARS);

export type ModelDraft = z.infer<typeof modelDraftSchema>;

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
