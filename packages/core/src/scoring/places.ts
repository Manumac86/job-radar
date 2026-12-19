// Countries and regions for the right-to-work rules and the market of an offer
// (work-eligibility D1, D4). Names are matched ignoring case and accents.

export const EU_STATES = [
  "Austria",
  "Belgium",
  "Bulgaria",
  "Croatia",
  "Cyprus",
  "Czechia",
  "Denmark",
  "Estonia",
  "Finland",
  "France",
  "Germany",
  "Greece",
  "Hungary",
  "Ireland",
  "Italy",
  "Latvia",
  "Lithuania",
  "Luxembourg",
  "Malta",
  "Netherlands",
  "Poland",
  "Portugal",
  "Romania",
  "Slovakia",
  "Slovenia",
  "Spain",
  "Sweden",
] as const;

/** EEA members outside the EU. */
export const EEA_EXTRA = ["Iceland", "Liechtenstein", "Norway"] as const;

/** The right-to-work choices shown in Settings. */
export const RIGHT_TO_WORK_CHOICES = ["EU/EEA", "UK", "US", "Canada", "Switzerland"] as const;

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

/** Aliases of each canonical place, already folded. */
const ALIASES: Record<string, string[]> = {
  US: ["us", "usa", "u.s.", "u.s.a.", "united states", "united states of america", "america"],
  UK: ["uk", "u.k.", "united kingdom", "great britain", "britain", "england", "scotland", "wales"],
  // No two-letter codes: "CA" is also California and "CH" is ambiguous in free text.
  Canada: ["canada"],
  Switzerland: ["switzerland", "schweiz", "suisse", "svizzera"],
  "EU/EEA": ["eu", "eea", "eu/eea", "eu / eea", "eu+eea", "european union", "europe", "emea"],
  Czechia: ["czechia", "czech republic"],
  Netherlands: ["netherlands", "the netherlands", "holland"],
  Spain: ["spain", "espana"],
  Germany: ["germany", "deutschland"],
};

const STATE_BY_NAME = new Map<string, string>(
  [...EU_STATES, ...EEA_EXTRA].map((s) => [fold(s), s]),
);

/** The canonical name of a place: a region (EU/EEA), a country, or the input trimmed. */
export function canonicalPlace(place: string): string {
  const p = fold(place);
  for (const [canon, aliases] of Object.entries(ALIASES)) {
    if (aliases.includes(p) || p === fold(canon)) return canon;
  }
  return STATE_BY_NAME.get(p) ?? place.trim();
}

/** True for an EU or EEA member state (canonical name). */
export function isEuEeaState(country: string): boolean {
  return STATE_BY_NAME.has(fold(country));
}

/**
 * The country a free-text place names: "Valencia, Spain" → Spain, "London, UK" → UK.
 * Tries the whole string, then each comma part from the last. Null when none is known.
 */
export function countryOf(place: string | null | undefined): string | null {
  if (!place?.trim()) return null;
  const parts = [place, ...place.split(",").reverse()];
  for (const part of parts) {
    const canon = canonicalPlace(part);
    if (canon === "EU/EEA") continue;
    if (Object.hasOwn(ALIASES, canon) || isEuEeaState(canon)) return canon;
  }
  return null;
}

/** Whether a right-to-work list covers a place (region or country). Unlisted places are "no". */
export function rightToWorkCovers(place: string, rightToWork: readonly string[]): boolean {
  const canon = canonicalPlace(place);
  const auth = rightToWork.map(canonicalPlace);
  if (auth.includes(canon)) return true;
  // EU/EEA covers each member state, by name or inside a longer place such as "Madrid, Spain".
  if (auth.includes("EU/EEA")) {
    const country = isEuEeaState(canon) ? canon : countryOf(place);
    if (country && isEuEeaState(country)) return true;
  }
  return false;
}
