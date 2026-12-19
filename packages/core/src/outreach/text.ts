/** Outreach audiences (company-people-outreach D5). */
export type OutreachAudienceKind = "decision_maker" | "recruiter" | "peer" | "referral";

export const OUTREACH_AUDIENCE_LABELS: Record<OutreachAudienceKind, string> = {
  decision_maker: "Decision maker",
  recruiter: "Recruiter",
  peer: "Peer",
  referral: "Referral request",
};

/** D7: a LinkedIn connection note's common limit, and a short message. */
export const CONNECTION_NOTE_CHARS = 300;
export const OUTREACH_MESSAGE_WORDS = 120;
/** The placeholder the model writes for the person; filled in locally on copy (D6). */
export const NAME_PLACEHOLDER = "[NAME]";

/** "Copy for…": the person's first name in place of [NAME], done locally (D6). */
export function fillName(text: string, fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] ?? "";
  return text.split(NAME_PLACEHOLDER).join(first || "there");
}
