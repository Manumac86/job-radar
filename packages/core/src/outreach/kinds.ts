/**
 * Who a person is to the search (company-people-outreach D1). A fixed word list suggests a kind
 * from the role: decision makers, recruiters, and engineers as peers (the contacts spec's paste
 * scenario). "Other" is always the owner's choice. No model is called.
 */
export type PersonKindChoice = "decision_maker" | "recruiter" | "peer" | "other";

export const PERSON_KIND_LABELS: Record<PersonKindChoice, string> = {
  decision_maker: "Decision maker",
  recruiter: "Recruiter",
  peer: "Peer",
  other: "Other",
};

const DECISION =
  /\b(?:cto|chief technology officer|vp(?: of)? engineering|vice president(?: of)? engineering|(?:head|director) of engineering|engineering (?:manager|director|lead(?:er)?)|(?:co-?)?founder)\b/i;
const PEER = /\b(?:engineer|developer|programmer|architect|sre)\b/i;
const RECRUITER = /\b(?:recruit(?:er|ing|ment)|talent|sourcer|sourcing)\b/i;

export function suggestKind(role: string | null | undefined): PersonKindChoice | null {
  if (!role?.trim()) return null;
  // "Talent" in a recruiter title wins over "Head of": a Head of Talent recruits.
  if (RECRUITER.test(role)) return "recruiter";
  if (DECISION.test(role)) return "decision_maker";
  if (PEER.test(role)) return "peer";
  return null;
}
