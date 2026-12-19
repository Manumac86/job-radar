import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  freelanceBelowMinimum,
  parsePreferences,
  payScenario,
  quickReply,
  replyLanguage,
  REPLY_QUESTIONS,
  type QuickReplyInput,
} from "../src/index";
import { loadSeedProfile } from "./seed-profile";

const prefs = loadSeedProfile().preferences;
const base: QuickReplyInput = {
  questions: REPLY_QUESTIONS,
  language: "en",
  scenario: "remote_home",
  pay: prefs.pay,
  facts: prefs.reply,
  cvVariant: "AI engineer",
};

const readSeed = () =>
  readFileSync(
    join(import.meta.dirname, "..", "..", "..", "profile-seed", "preferences.yaml"),
    "utf8",
  );

describe("pay ranges (pay-and-quick-reply D1)", () => {
  const withPay = (pay: string) =>
    parsePreferences(`${readSeed().replace(/\npay:[\s\S]*?\n\n/, "\n")}\npay:\n${pay}\n`);
  it("accepts a range and a missing scenario", () => {
    const r = withPay("  uk: { min: 70000, max: 90000, currency: GBP }");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.pay).toEqual({ uk: { min: 70000, max: 90000, currency: "GBP" } });
  });
  it("refuses decimals, which could print as one figure", () => {
    const r = withPay("  uk: { min: 70000.2, max: 70000.4, currency: GBP }");
    expect(r.ok).toBe(false);
  });
  it("refuses a single figure", () => {
    const r = withPay("  uk: { min: 80000, max: 80000, currency: GBP }");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(" ")).toMatch(/pay\.uk\.max: Give a range/);
  });
  it("warns, without failing, when the freelance range starts below the scoring minimum", () => {
    expect(
      freelanceBelowMinimum({ freelance_day: { min: 350, max: 500, currency: "EUR" } }, 400),
    ).toMatch(/starts at 350 EUR a day, below the 400 EUR minimum/);
    expect(freelanceBelowMinimum(prefs.pay, prefs.rates.min_daily_eur)).toBeNull();
  });
});

describe("quick reply (pay-and-quick-reply D2)", () => {
  it("answers every question from the profile, in English", () => {
    const text = quickReply(base);
    expect(text).toContain("I'm based in Lisbon, Portugal (UTC+0), remote.");
    expect(text).toContain("For this role I'm looking at €55,000 to €70,000 gross a year.");
    expect(text).toContain("Working hours: full time, with 4 hours of overlap with US East.");
    expect(text).toContain("I can start with four weeks' notice.");
    expect(text).toContain("You can reach me on +351 900 000 000.");
    expect(text).toContain("Good times for a call: weekdays 10:00–13:00 Lisbon time.");
    expect(text).toContain("My LinkedIn: https://www.linkedin.com/in/alex-rivera-example");
    expect(text).toContain("I'll send my CV (AI engineer version) right away.");
  });

  it("writes the Spanish template and the day rate for a contract", () => {
    const text = quickReply({
      ...base,
      language: "es",
      scenario: "freelance_day",
      questions: ["pay", "start"],
    });
    expect(text).toMatch(/^Hola \[NAME\]/);
    expect(text).toMatch(/Mi tarifa diaria es de 450\s€ a 600\s€\./);
    expect(text).toContain("Puedo empezar with four weeks' notice.");
    expect(text).not.toContain("LinkedIn");
  });

  it("leaves a missing fact as [TO FILL: …], never invented", () => {
    const text = quickReply({ ...base, facts: {}, pay: {}, questions: ["phone", "pay"] });
    expect(text).toContain("[TO FILL: your phone]");
    expect(text).toContain("[TO FILL: your range (Remote from home (yearly gross))]");
  });
});

describe("pay scenario and language (pay-and-quick-reply D3, D4)", () => {
  it.each([
    [{ contract: true, market: "uk" }, "freelance_day"],
    [{ contract: false, market: "uk" }, "uk"],
    [{ contract: false, market: "rest_of_europe", location: "Zürich, CH (hybrid)" }, "switzerland"],
    [{ contract: false }, "remote_home"],
    [{ contract: false, location: "Remote, Europe (not Switzerland)" }, "remote_home"],
  ] as const)("%o → %s", (input, scenario) => {
    expect(payScenario(input)).toBe(scenario);
  });
  it("Spanish for a Spanish description, English otherwise", () => {
    expect(
      replyLanguage(
        "Buscamos una persona para el equipo de producto con experiencia en la plataforma y en el trabajo con datos.",
      ),
    ).toBe("es");
    expect(
      replyLanguage("We are looking for an engineer to join the team and work with our data."),
    ).toBe("en");
    expect(replyLanguage(null)).toBe("en");
    // French and Portuguese share some words with Spanish; they default to English.
    expect(
      replyLanguage(
        "Nous cherchons une personne pour rejoindre la équipe de produit, avec des projets en cours et que vous aimez.",
      ),
    ).toBe("en");
    expect(
      replyLanguage(
        "Procuramos uma pessoa para a equipe de produto, com experiência em dados e que você goste.",
      ),
    ).toBe("en");
  });
});
