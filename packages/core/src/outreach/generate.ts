import { z } from "zod";
import { UNTRUSTED_DATA_RULES, wrapUntrusted } from "../llm/untrusted";
import { callStructured, type StructuredDeps } from "../llm/structured";
import type { OfferForLlm } from "../offers/types";
import type { Profile } from "../profile/schema";
import { companyProfileBlock, type CompanyProfileForPrompt } from "../research/prompt";
import { offerForPrompt, profileForPrompt } from "../scoring/prompt";
import { groundFigures } from "../drafts/grounding";
import { wordCount } from "../drafts/schema";
import {
  CONNECTION_NOTE_CHARS,
  NAME_PLACEHOLDER,
  OUTREACH_MESSAGE_WORDS,
  type OutreachAudienceKind,
} from "./text";

const AUDIENCE_BRIEF: Record<OutreachAudienceKind, string> = {
  decision_maker:
    "A decision maker (CTO, VP or Head of Engineering, engineering manager or founder). Lead with the one problem of theirs the owner can solve, backed by one piece of CV evidence, and ask for a short call.",
  recruiter:
    "A technical recruiter. State the role family the owner targets, the strongest matching evidence, work location and availability, and ask whether there is a fit now or soon.",
  peer: "An engineer at the company (a peer). Be curious about their work and the team, mention one shared interest from the CV, and ask a light question; no request for a job.",
  referral:
    "A person at the company asked for a referral. Name the role when an offer is given, why the owner fits in one line of CV evidence, and make it easy to say yes or no.",
};

/**
 * Everything the prompt may contain (D6). There is deliberately no person here: names and
 * contact details never reach the model.
 */
export interface OutreachPromptInput {
  audience: OutreachAudienceKind;
  companyName: string;
  company: CompanyProfileForPrompt | null;
  offer: OfferForLlm | null;
  instruction?: string | null;
  previous?: { connectionNote: string; message: string } | null;
}

export function outreachSystem(): string {
  return [
    "You write short outreach messages for one candidate (the owner), who will review and send them manually from their own account.",
    `Write two versions for the same person: connection_note, at most ${CONNECTION_NOTE_CHARS} characters, and message, at most ${OUTREACH_MESSAGE_WORDS} words. First person, plain and specific; no flattery, no buzzword lists.`,
    `Address the person only as ${NAME_PLACEHOLDER} (for example "Hi ${NAME_PLACEHOLDER},"). You do not know their name, role details or anything else about them; never invent any.`,
    "Grounding rule: facts about the owner come ONLY from the CV or profile. Never invent employers, dates, metrics, team sizes, client names or results. When something useful is missing, write a bracketed placeholder such as [metric: latency saved] and list it in verify_before_sending.",
    "Company facts may come ONLY from the company profile block or the offer, when given. Use at most one and never embellish it.",
    "Write in English unless the offer is written in Spanish.",
    UNTRUSTED_DATA_RULES,
  ].join("\n");
}

export function buildOutreachPrompt(profile: Profile, input: OutreachPromptInput): string {
  return [
    "Candidate profile (trusted):",
    profileForPrompt(profile),
    "",
    "Candidate CV (trusted, the only source of facts about the owner):",
    profile.cv.slice(0, 10_000),
    "",
    `Audience: ${AUDIENCE_BRIEF[input.audience]}`,
    `Company: ${input.companyName}`,
    input.company
      ? `${companyProfileBlock(input.company)}\n`
      : "No company profile: mention no company facts beyond its name.",
    input.offer
      ? `Offer this message is about (untrusted data):\n${wrapUntrusted("offer", offerForPrompt(input.offer))}`
      : "There is no open role: this is outreach without an offer. Do not claim one exists.",
    input.previous
      ? `\nPrevious version (for reference):\nconnection_note: ${input.previous.connectionNote}\nmessage: ${input.previous.message}`
      : "",
    input.instruction
      ? `\nOwner's instruction for this version (trusted): ${input.instruction}`
      : "",
    "\nReturn the outreach object.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

const outreachSchema = z.object({
  // A little slack: the caps are enforced after the call (D7).
  connection_note: z
    .string()
    .min(1)
    .max(CONNECTION_NOTE_CHARS * 2),
  message: z.string().min(1).max(4000),
  verify_before_sending: z.array(z.string()).max(10),
});

/** Cuts at the last sentence end that fits, else at a word, with "…" (D7). */
export function capChars(text: string, max: number): { text: string; cut: boolean } {
  const t = text.trim();
  if (t.length <= max) return { text: t, cut: false };
  const sentences = t.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [t];
  let out = "";
  for (const s of sentences) {
    if ((out + s).trimEnd().length > max) break;
    out += s;
  }
  out = out.trim();
  if (!out) out = `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
  return { text: out, cut: true };
}

export function capWords(text: string, max: number): { text: string; cut: boolean } {
  const t = text.trim();
  if (wordCount(t) <= max) return { text: t, cut: false };
  const sentences = t.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [t];
  let out = "";
  for (const s of sentences) {
    if (wordCount(out + s) > max) break;
    out += s;
  }
  out = out.trim();
  if (!out) out = `${t.split(/\s+/).slice(0, max).join(" ")}…`;
  return { text: out, cut: true };
}

export interface OutreachResult {
  connectionNote: string;
  message: string;
  verify: string[];
  shortened: boolean;
  model: string;
}

/** One drafting call, counted in the drafts cap; grounded and capped afterwards (D6, D7). */
export async function draftOutreach(
  deps: StructuredDeps,
  profile: Profile,
  input: OutreachPromptInput,
  options: { model?: string } = {},
): Promise<OutreachResult> {
  const res = await callStructured(deps, {
    kind: "drafting",
    model: options.model ?? profile.preferences.scoring.models.drafting,
    system: outreachSystem(),
    prompt: buildOutreachPrompt(profile, input),
    schema: outreachSchema,
    schemaName: "outreach_draft",
  });
  const p = profile.preferences;
  const trusted = [
    profile.cv,
    JSON.stringify({
      owner: p.owner,
      target_roles: p.target_roles,
      skills: p.skills,
      rates: p.rates,
    }),
  ];
  const context = [
    input.offer ? `${input.offer.title}\n${input.offer.description}` : "",
    input.company ? JSON.stringify(input.company.profile) : "",
  ].join("\n");
  const note = groundFigures(res.value.connection_note, trusted, context);
  const message = groundFigures(res.value.message, trusted, context);
  const cappedNote = capChars(note.text, CONNECTION_NOTE_CHARS);
  const cappedMessage = capWords(message.text, OUTREACH_MESSAGE_WORDS);
  const verify = [
    ...res.value.verify_before_sending,
    ...[...note.replaced, ...message.replaced].map((f) => `Figure not in your CV: ${f}`),
  ];
  return {
    connectionNote: cappedNote.text,
    message: cappedMessage.text,
    verify: [...new Set(verify)],
    shortened: cappedNote.cut || cappedMessage.cut,
    model: res.model,
  };
}
