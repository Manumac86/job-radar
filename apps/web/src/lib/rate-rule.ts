/**
 * A suggested rate is shown only for contract work (redesign D8): a salaried role's pay is a
 * range the owner gives, not a rate the draft proposes.
 */
export function showSuggestedRate(engagementType: string): boolean {
  return engagementType === "contract";
}
