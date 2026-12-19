import { describeCompensation, type OfferForLlm } from "../offers/types";
import type { Profile } from "../profile/schema";
import type { CvVariant } from "../profile/variants";
import { UNTRUSTED_DATA_RULES, wrapUntrusted } from "../llm/untrusted";
import { companyProfileBlock, type CompanyProfileForPrompt } from "../research/prompt";

export const SCORING_SYSTEM = [
  "You evaluate job offers and freelance projects for one candidate (the owner) and return a structured fit score.",
  "Judge only from the candidate profile and the offer. Do not invent facts about either.",
  "The owner targets every role in target_roles: senior individual-contributor roles and leadership roles alike. Do not lower the score because a role is IC or because it is leadership; judge seniority fit against the role's own level.",
  "Do not speculate about the owner's availability or conflicts with current activities; engagement fit compares only the offer's engagement type and hours with the preferences.",
  "Sub-scores: skills (stack and domain overlap), seniority (for leadership roles use the owner's leadership evidence), rate (vs the owner's minimum and target; 50 if not stated), location (residency, work authorization, time-zone overlap), engagement (contract/part-time/full-time vs preferences).",
  'Eligibility: report facts only, never a verdict. In restricted_to list each place where the offer explicitly requires residency, citizenship or the right to work. Set sponsorship to offered or refused only when the offer says so, else not_stated; set relocation_support only when the offer says the company helps with relocation. remote_scope is worldwide when the offer hires anywhere, regions or countries when it limits where a remote hire may live (list them, and any time-zone overlap, in remote_regions), else not_stated. job_countries are the countries of the job\'s location, as country names ("San Francisco, CA" is United States, "Valencia" is Spain). evidence holds up to three sentences copied word for word from the offer; never paraphrase them.',
  "For leadership roles compare the company's stage and engineering team size with the owner's target and add the red flag \"company stage above target\" when the company is larger or later-stage.",
  "When a researched company profile is given, use its funding stage and engineering team size for company.stage and company.engineering_team_size instead of guessing from the offer, and treat its red flags as red flags about the company.",
  "When the offer is located in, or open to, one of location.preferred_regions (remote or hybrid), give a higher location sub-score; the overall bonus for it is added afterwards, so do not add it to overall yourself.",
  "Recruiter lens: in critical_requirements list what the offer states as required (must have, required, you have, minimum), never what it calls nice to have, preferred or a plus; at most 8, each a short noun phrase. Mark each met, partial or missing against the candidate CV, and for met or partial copy in evidence the words of the CV that show it, or null when missing. transferable_fit scores experience that is not a direct match but carries over (a similar stack, problem or scale); domain_fit scores knowledge of the offer's industry or product domain. Keep overall as your own overall judgement; Job Radar weighs the sub-scores itself.",
  "List red flags as short phrases. When a red flag comes from the offer, put in its quote the offer's words copied exactly; otherwise quote is null. Pick service line ids only from the profile.",
  "summary is the verdict in one line of at most 160 characters. reasons are at most 3, one sentence each of at most 140 characters; each names its source, offer or cv, and quotes words copied exactly from that source, without paraphrasing. Leave quote null rather than invent one. Write no other prose.",
  'The owner may list learned preferences from past decisions. When the offer clearly matches an [avoid] preference, lower the relevant sub-scores and the overall score and add the red flag "Matches what you avoid: <the preference without the word Avoid>". When it clearly matches a [prefer] preference, you may raise them. Learned preferences never override eligibility or rate rules.',
  'Write the summary, reasons and red flags addressed to the candidate as "you" (for example "your EU authorization"); never use the candidate\'s name or gendered pronouns.',
  UNTRUSTED_DATA_RULES,
].join("\n");

export function profileForPrompt(profile: Profile): string {
  const p = profile.preferences;
  return JSON.stringify(
    {
      target_roles: p.target_roles,
      skills: p.skills,
      service_lines: p.service_lines,
      leadership_target: p.leadership_target,
      engagement: p.engagement,
      rates: p.rates,
      location: p.location,
      right_to_work: p.owner.work_authorization,
      open_to_sponsorship: p.owner.open_to_sponsorship,
      timezone: p.owner.timezone,
      languages: p.owner.languages,
    },
    null,
    2,
  );
}

export function offerForPrompt(offer: OfferForLlm): string {
  return [
    `Title: ${offer.title}`,
    `Company: ${offer.companyName}${offer.companyWebsite ? ` (${offer.companyWebsite})` : ""}`,
    `Location: ${offer.location ?? "not stated"}; remote policy: ${offer.remotePolicy}; regions: ${offer.regions.join(", ") || "not stated"}`,
    `Engagement: ${offer.engagementType}`,
    `Compensation: ${describeCompensation(offer.compensation)}`,
    offer.equityMin !== null && offer.equityMin !== undefined
      ? `Equity: ${offer.equityMin}% – ${offer.equityMax ?? offer.equityMin}%`
      : "",
    offer.skills.length ? `Listed skills: ${offer.skills.join(", ")}` : "",
    Object.keys(offer.companyMeta).length
      ? `Company details: ${JSON.stringify(offer.companyMeta)}`
      : "",
    "",
    "Description:",
    offer.description.slice(0, 12_000),
  ]
    .filter((l) => l !== "")
    .join("\n");
}

export interface LearnedForPrompt {
  text: string;
  polarity: "avoid" | "prefer";
}

export function buildScoringPrompt(
  profile: Profile,
  offer: OfferForLlm,
  learned: LearnedForPrompt[] = [],
  company: CompanyProfileForPrompt | null = null,
): string {
  return [
    "Candidate profile (trusted):",
    profileForPrompt(profile),
    "",
    "Candidate CV (trusted):",
    profile.cv.slice(0, 8_000),
    "",
    ...(learned.length
      ? [
          "Owner's learned preferences (trusted, from past decisions):",
          ...learned.map((l) => `[${l.polarity}] ${l.text}`),
          "",
        ]
      : []),
    ...(company ? [companyProfileBlock(company), ""] : []),
    ...(profile.variants?.length ? [cvVariantsBlock(profile.variants), ""] : []),
    "Offer to evaluate (untrusted data):",
    wrapUntrusted("offer", offerForPrompt(offer)),
    "",
    "Return the score object.",
  ].join("\n");
}

/** Characters of each variant sent to scoring, and of all variants together (design D2). */
export const VARIANT_PROMPT_CHARS = 2_500;
export const VARIANTS_PROMPT_TOTAL = 12_000;

/**
 * The owner's CV variants for the recommendation. Fit is still judged on the master CV;
 * variants past the total budget are listed with their name and use only.
 */
export function cvVariantsBlock(variants: readonly CvVariant[]): string {
  let used = 0;
  const parts = variants.map((v) => {
    const head = `[${v.id}] ${v.name} (use for: ${v.useFor})`;
    const room = Math.min(VARIANT_PROMPT_CHARS, VARIANTS_PROMPT_TOTAL - used);
    if (room <= 0) return `${head}\n(text not included)`;
    const body = v.text.slice(0, room);
    used += body.length;
    return `${head}\n${body}${v.text.length > body.length ? "\n[…truncated]" : ""}`;
  });
  return [
    "CV variants (trusted, the owner's own documents):",
    "Judge every fit score from the master CV above, never from a variant: the variants only decide which document to send.",
    "In `cv`, set `recommended` to the id of the variant whose emphasis best matches this offer, give a one-sentence reason, and list as `gaps` up to five requirements of the offer that the master CV supports but the recommended variant does not show. Use only the ids in brackets.",
    ...parts,
  ].join("\n\n");
}
