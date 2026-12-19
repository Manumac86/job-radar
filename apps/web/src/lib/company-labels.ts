/** Labels for target companies (target-companies). Unset values read "to confirm" (D2). */
export const TO_CONFIRM = "to confirm";

export function marketLabel(market: string | null, homeCountry: string | null): string {
  switch (market) {
    case "remote_home":
      return `Remote from ${homeCountry ?? "home"}`;
    case "uk":
      return "UK (sponsorship only)";
    case "switzerland":
      return "Switzerland";
    case "other":
      return "Other";
    default:
      return "Not chosen";
  }
}

export const MARKET_KEYS = ["remote_home", "uk", "switzerland", "other"] as const;

export const STATUS_LABELS: Record<string, string> = {
  researching: "Researching",
  contacted: "Contacted",
  in_process: "In process",
  parked: "Parked",
};

export const ROUTE_LABELS: Record<string, string> = {
  local_entity: "Local entity",
  eor: "Employer of Record",
  contractor: "Contractor",
  unknown: "Unknown",
};

export const ATS_LABELS: Record<string, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
  workable: "Workable",
  other: "Other",
  unknown: "Unknown",
};

/** "Yes", "No" or "to confirm" for a tri-state hiring value. */
export const yesNo = (v: string | null) => (v === "yes" ? "Yes" : v === "no" ? "No" : TO_CONFIRM);

/** A UK target that will not sponsor cannot hire the owner there (target-companies "Markets"). */
export const ukNeedsSponsorship = (c: { market: string | null; sponsorship: string | null }) =>
  c.market === "uk" && c.sponsorship === "no";
