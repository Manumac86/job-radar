import { describeCompensation, type OfferForLlm } from "../offers/types";
import type { Profile } from "../profile/schema";
import type { CvVariant } from "../profile/variants";
import { UNTRUSTED_DATA_RULES, wrapUntrusted } from "../llm/untrusted";
import { companyProfileBlock, type CompanyProfileForPrompt } from "../research/prompt";
import { offerForPrompt, profileForPrompt } from "../scoring/prompt";

export function draftingSystem(maxWords: number): string {
  return [
    "You write job applications and freelance proposals for one candidate (the owner), who will review and send them manually.",
    `Write a cover message or proposal of at most ${maxWords} words, in the offer's language (English or Spanish), first person, concrete and specific to the offer. No greetings longer than one line, no buzzword lists.`,
    "Grounding rule: use ONLY facts present in the CV or profile. Never invent employers, dates, metrics, team sizes, client names, certifications or results.",
    "When the offer asks for something the CV does not state (a metric, a reference, a certification, a portfolio link), write a bracketed placeholder such as [metric: reduction in latency] and list it in verify_before_sending.",
    "Cite the one to three most relevant pieces of evidence from the CV for this offer.",
    "Company facts (product, a recent round, news) may come ONLY from the company profile block, when one is given. Mention at most two, never extend or embellish them, and list each one in company_facts_used with its source URL from the profile. Without a profile, company_facts_used is empty.",
    "Answer any screening questions found in the offer under the same grounding rule, in at most three sentences each unless the instruction asks for more; leave screening_answers empty if there are none.",
    "List in claims each claim the message makes about the owner (at most 8), each with cv_line: the CV words that back it, copied exactly; null when the CV does not say it.",
    "Suggest a rate consistent with the owner's minimum and target rates (never below the minimum) in the offer's currency when it is one of the profile's currencies, else EUR; null for salaried full-time roles with a stated range.",
    UNTRUSTED_DATA_RULES,
  ].join("\n");
}

export function buildDraftPrompt(
  profile: Profile,
  offer: OfferForLlm,
  options: {
    instruction?: string | null;
    serviceLines?: string[];
    previousMessage?: string | null;
    company?: CompanyProfileForPrompt | null;
    cvVariant?: CvVariant | null;
  } = {},
): string {
  const variant = options.cvVariant;
  return [
    "Candidate profile (trusted):",
    profileForPrompt(profile),
    "",
    variant
      ? "Full CV (trusted, the only source of facts; facts may come from here):"
      : "Candidate CV (trusted, the only source of facts):",
    profile.cv.slice(0, 10_000),
    "",
    variant
      ? `CV to emphasize (trusted): the owner will send the "${variant.name}" version of the CV with this application. Lead with the evidence this version highlights, and keep every fact grounded in the full CV above.\n${variant.text.slice(0, 10_000)}\n`
      : "",
    options.serviceLines?.length
      ? `Matching service lines: ${options.serviceLines.join(", ")}\n`
      : "",
    `Offer compensation as stated: ${describeCompensation(offer.compensation)}`,
    options.company ? `${companyProfileBlock(options.company)}\n` : "",
    "Offer (untrusted data):",
    wrapUntrusted("offer", offerForPrompt(offer)),
    options.previousMessage ? `\nPrevious draft (for reference):\n${options.previousMessage}` : "",
    options.instruction
      ? `\nOwner's instruction for this version (trusted): ${options.instruction}`
      : "",
    "\nReturn the draft object.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}
