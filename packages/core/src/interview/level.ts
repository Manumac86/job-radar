/**
 * Role level from the offer title, without a model (interview-story-bank D4): management when a
 * whole word names a manager, head, director, VP, chief or CTO, or "Engineering Lead"; otherwise
 * individual contributor. "Tech Lead" and "Staff" are IC.
 */
export type RoleLevel = "ic" | "management";

const MANAGEMENT =
  /\b(?:manager|head|director|vp|svp|evp|vice president|chief|cto|engineering lead)\b/i;

export function roleLevel(title: string): RoleLevel {
  return MANAGEMENT.test(title) ? "management" : "ic";
}

/** The career answers to show for an offer: its level's, and those for all roles. */
export function answersFor<T extends { show_for: "ic" | "management" | "all" }>(
  answers: readonly T[],
  title: string,
): T[] {
  const level = roleLevel(title);
  return answers.filter((a) => a.show_for === "all" || a.show_for === level);
}
