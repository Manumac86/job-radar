// Recruiter quick reply (pay-and-quick-reply D2–D4): fixed sentences filled from the profile in
// code. No model is called, so every figure is exactly the profile's; a missing fact is left as
// "[TO FILL: …]". The sentences are Job Radar's own wording.

export const PAY_SCENARIOS = ["remote_home", "uk", "switzerland", "freelance_day"] as const;
export type PayScenario = (typeof PAY_SCENARIOS)[number];

export const PAY_SCENARIO_LABELS: Record<PayScenario, string> = {
  remote_home: "Remote from home (yearly gross)",
  uk: "UK (yearly gross)",
  switzerland: "Switzerland (yearly gross)",
  freelance_day: "Freelance (day rate)",
};

export const REPLY_QUESTIONS = [
  "location",
  "pay",
  "hours",
  "start",
  "phone",
  "call_slots",
  "linkedin",
  "cv",
] as const;
export type ReplyQuestion = (typeof REPLY_QUESTIONS)[number];

export const REPLY_QUESTION_LABELS: Record<ReplyQuestion, string> = {
  location: "Location",
  pay: "Pay",
  hours: "Hours",
  start: "Start date",
  phone: "Phone",
  call_slots: "Call slots",
  linkedin: "LinkedIn",
  cv: "CV",
};

export type ReplyLanguage = "en" | "es";

export interface PayRange {
  min: number;
  max: number;
  currency: string;
}

export interface ReplyFacts {
  location?: string | undefined;
  hours?: string | undefined;
  start?: string | undefined;
  phone?: string | undefined;
  call_slots?: string | undefined;
  linkedin_url?: string | undefined;
}

/** A few Swiss places the location text may name (D3); the country itself always counts. */
const SWISS =
  /\b(?:switzerland|suisse|schweiz|svizzera|suiza|zurich|zürich|geneva|genève|geneve|basel|bern|lausanne|lugano|zug|lucerne|luzern|winterthur)\b/i;

const NOT_SWISS =
  /\b(?:not|no|excluding|except|outside(?: of)?|ex\.?)\s+(?:in\s+)?(?:switzerland|suisse|schweiz|svizzera|suiza)\b/i;

/** The pay scenario for an offer (D3), from its market and location text; the owner can switch it. */
export function payScenario(input: {
  contract: boolean;
  market?: string | null;
  location?: string | null;
}): PayScenario {
  if (input.contract) return "freelance_day";
  if (input.market === "uk") return "uk";
  // "Europe (not Switzerland)" names the country only to exclude it.
  if (input.location && SWISS.test(input.location) && !NOT_SWISS.test(input.location))
    return "switzerland";
  return "remote_home";
}

// Words only Spanish uses among the languages offers come in; French and Portuguese share
// "de", "la", "en", "que" and "un", so those are not counted (review of A-0063).
const SPANISH =
  /\b(?:el|los|las|del|y|con|por|una|es|está|experiencia|buscamos|equipo|trabajo|empresa|también|años)\b/gi;
const OTHER_ROMANCE =
  /\b(?:les|des|nous|vous|pour|avec|est|une|não|você|uma|com|são|também|equipe)\b/gi;
const ENGLISH = /\b(?:the|and|of|to|with|for|we|you|our|is|are|team|experience|work)\b/gi;

/** Spanish when the offer text reads as Spanish by a stop-word count (D4). */
export function replyLanguage(description: string | null | undefined): ReplyLanguage {
  const text = description ?? "";
  const es = text.match(SPANISH)?.length ?? 0;
  const en = text.match(ENGLISH)?.length ?? 0;
  const other = text.match(OTHER_ROMANCE)?.length ?? 0;
  return es > en && es > other && es >= 4 ? "es" : "en";
}

function money(n: number, currency: string, lang: ReplyLanguage): string {
  return new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-GB", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(n);
}

const T = {
  en: {
    open: "Hi [NAME], thanks for reaching out.",
    close: "Happy to talk about the role.",
    fill: (what: string) => `[TO FILL: ${what}]`,
    location: (v: string) => `I'm based in ${v}.`,
    payYear: (lo: string, hi: string) =>
      `For this role I'm looking at ${lo} to ${hi} gross a year.`,
    payDay: (lo: string, hi: string) => `My day rate is ${lo} to ${hi}.`,
    hours: (v: string) => `Working hours: ${v}.`,
    start: (v: string) => `I can start ${v}.`,
    phone: (v: string) => `You can reach me on ${v}.`,
    slots: (v: string) => `Good times for a call: ${v}.`,
    linkedin: (v: string) => `My LinkedIn: ${v}`,
    cv: (v: string | null) =>
      v ? `I'll send my CV (${v} version) right away.` : "I'll send my CV right away.",
    what: {
      location: "where you are based",
      pay: "your range",
      hours: "your working hours",
      start: "your start date",
      phone: "your phone",
      call_slots: "your call slots",
      linkedin: "your LinkedIn URL",
    },
  },
  es: {
    open: "Hola [NAME], gracias por escribirme.",
    close: "Encantado de hablar del puesto.",
    fill: (what: string) => `[TO FILL: ${what}]`,
    location: (v: string) => `Vivo en ${v}.`,
    payYear: (lo: string, hi: string) =>
      `Para este puesto busco entre ${lo} y ${hi} brutos al año.`,
    payDay: (lo: string, hi: string) => `Mi tarifa diaria es de ${lo} a ${hi}.`,
    hours: (v: string) => `Horario: ${v}.`,
    start: (v: string) => `Puedo empezar ${v}.`,
    phone: (v: string) => `Puedes llamarme al ${v}.`,
    slots: (v: string) => `Buenos momentos para una llamada: ${v}.`,
    linkedin: (v: string) => `Mi LinkedIn: ${v}`,
    cv: (v: string | null) =>
      v ? `Te envío mi CV (versión ${v}) ahora mismo.` : "Te envío mi CV ahora mismo.",
    what: {
      location: "dónde vives",
      pay: "tu rango",
      hours: "tu horario",
      start: "tu fecha de inicio",
      phone: "tu teléfono",
      call_slots: "tus horas para llamadas",
      linkedin: "tu URL de LinkedIn",
    },
  },
} as const;

export interface QuickReplyInput {
  questions: readonly ReplyQuestion[];
  language: ReplyLanguage;
  scenario: PayScenario;
  pay: Partial<Record<PayScenario, PayRange>>;
  facts: ReplyFacts;
  /** The CV variant recommended for the offer; null for the master CV or none. */
  cvVariant: string | null;
}

/** The reply text, the ticked answers in a fixed order between an opening and a closing. */
export function quickReply(input: QuickReplyInput): string {
  const t = T[input.language];
  const f = input.facts;
  const ask = new Set(input.questions);
  const v = (value: string | undefined, key: keyof typeof t.what) =>
    value?.trim() ? value.trim() : t.fill(t.what[key]);
  const lines: string[] = [];
  for (const q of REPLY_QUESTIONS) {
    if (!ask.has(q)) continue;
    if (q === "location") lines.push(t.location(v(f.location, "location")));
    if (q === "pay") {
      const r = input.pay[input.scenario];
      if (!r) lines.push(t.fill(`${t.what.pay} (${PAY_SCENARIO_LABELS[input.scenario]})`));
      else {
        const lo = money(r.min, r.currency, input.language);
        const hi = money(r.max, r.currency, input.language);
        lines.push(input.scenario === "freelance_day" ? t.payDay(lo, hi) : t.payYear(lo, hi));
      }
    }
    if (q === "hours") lines.push(t.hours(v(f.hours, "hours")));
    if (q === "start") lines.push(t.start(v(f.start, "start")));
    if (q === "phone") lines.push(t.phone(v(f.phone, "phone")));
    if (q === "call_slots") lines.push(t.slots(v(f.call_slots, "call_slots")));
    if (q === "linkedin") lines.push(t.linkedin(v(f.linkedin_url, "linkedin")));
    if (q === "cv") lines.push(t.cv(input.cvVariant));
  }
  return [t.open, "", ...lines, "", t.close].join("\n");
}

/**
 * Settings' warning, not an error (D1): a freelance range that starts below the minimum day rate
 * used for scoring.
 */
export function freelanceBelowMinimum(
  pay: Partial<Record<PayScenario, PayRange>>,
  minDailyEur: number,
): string | null {
  const r = pay.freelance_day;
  if (!r || r.currency !== "EUR" || r.min >= minDailyEur) return null;
  return `Your freelance range starts at ${r.min} EUR a day, below the ${minDailyEur} EUR minimum used for scoring.`;
}
