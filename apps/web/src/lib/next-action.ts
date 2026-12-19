/**
 * The one suggested next action on the decision card (redesign D3). Fixed rules, no model:
 * it costs nothing and the same offer always gets the same advice.
 */
export interface NextActionInput {
  triage: "new" | "shortlisted" | "dismissed" | "filtered" | "archived";
  eligibility: string | null;
  score: number | null;
  /** The owner's thresholds (candidate-profile). */
  thresholds: { strong: number; possible: number };
  application: {
    stage: string;
    closing: boolean;
    /** An open next step, with its due date when it has one. */
    nextStep: { description: string; dueAt: Date | null } | null;
    contactRecorded: boolean;
  } | null;
  /** A person known at the company, not yet contacted, if any. */
  personToContact: { name: string; role: string | null } | null;
  now: Date;
}

export type NextActionKind =
  | "restore"
  | "dismiss"
  | "next_step"
  | "wait"
  | "message"
  | "apply"
  | "shortlist"
  | "decide"
  | "none";

export interface NextAction {
  kind: NextActionKind;
  /** The action, in a few words. */
  label: string;
  /** Why, in one short line. */
  why: string;
}

const NOT_ELIGIBLE = new Set(["not_eligible"]);

export function nextAction(i: NextActionInput): NextAction {
  if (i.triage === "dismissed")
    return { kind: "restore", label: "Restore if it is worth a second look", why: "Dismissed" };
  if (i.triage === "filtered" || i.triage === "archived")
    return { kind: "none", label: "Nothing to do", why: "Filtered out before scoring" };
  const app = i.application;
  if (app) {
    if (app.closing) return { kind: "none", label: "Nothing to do", why: "The process is closed" };
    if (app.nextStep) {
      const due = app.nextStep.dueAt;
      const overdue = due && due.getTime() <= i.now.getTime();
      return {
        kind: "next_step",
        label: app.nextStep.description,
        why: due ? (overdue ? "Next step due now" : "Next step planned") : "Next step",
      };
    }
    if (!app.contactRecorded && i.personToContact)
      return {
        kind: "message",
        label: `Message ${i.personToContact.name}`,
        why: "Applied without a contact; someone is known at the company",
      };
    return { kind: "wait", label: "Wait for a reply, or update the stage", why: "Applied" };
  }
  if (i.eligibility && NOT_ELIGIBLE.has(i.eligibility))
    return { kind: "dismiss", label: "Dismiss", why: "Not eligible" };
  if (i.personToContact)
    return {
      kind: "message",
      label: `Message ${i.personToContact.name}`,
      why: i.personToContact.role
        ? `${i.personToContact.role}, known at the company, not contacted yet`
        : "Known at the company, not contacted yet",
    };
  if (i.triage === "shortlisted") return { kind: "apply", label: "Apply", why: "Shortlisted" };
  if (i.score === null)
    return { kind: "decide", label: "Shortlist or dismiss", why: "Not scored yet" };
  if (i.score >= i.thresholds.strong)
    return { kind: "shortlist", label: "Shortlist", why: "Strong match" };
  if (i.score < i.thresholds.possible)
    return { kind: "dismiss", label: "Dismiss", why: "Below your possible threshold" };
  return { kind: "decide", label: "Shortlist or dismiss", why: "Possible match" };
}
