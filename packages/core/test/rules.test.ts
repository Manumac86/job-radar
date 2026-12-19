import { describe, expect, it } from "vitest";
import {
  NO_ELIGIBILITY_SIGNALS,
  applyRules,
  quoteAbout,
  classify,
  rateBelowMinimum,
  statedResidency,
  type ModelScore,
  type RuleInput,
  uniformSubScores,
} from "../src/index";
import { loadSeedProfile } from "./seed-profile";

const prefs = loadSeedProfile().preferences;

const model = (overrides: Partial<ModelScore> = {}): ModelScore => ({
  overall: 88,
  summary: "Strong overlap with agentic RAG and Next.js work.",
  reasons: [],
  red_flags: [],
  service_lines: ["agentic-rag"],
  ...uniformSubScores(overrides.overall ?? 88),
  is_leadership: false,
  eligibility: { ...NO_ELIGIBILITY_SIGNALS, restricted_to: [] },
  company: { stage: "unknown", engineering_team_size: null },
  ...overrides,
});

const offer = (overrides: Partial<RuleInput> = {}): RuleInput => ({
  title: "Senior AI Engineer",
  location: "Remote (Europe)",
  regions: ["Europe"],
  description: "Agentic RAG.",
  compensation: null,
  companyMeta: {},
  ...overrides,
});

describe("hard eligibility rules", () => {
  it("caps a US-only offer at 30 with the red flag, even if the model missed it", () => {
    const r = applyRules(
      model(),
      offer({ location: "Remote (US) · US citizen/visa only", regions: ["US"] }),
      prefs,
    );
    expect(r.overall).toBe(30);
    expect(r.modelOverall).toBe(88);
    expect(r.scoreClass).toBe("weak");
    expect(r.redFlags.map((f) => f.text)).toContain("US right to work required");
  });

  it("caps on the model's restricted_to too", () => {
    const r = applyRules(
      model({ eligibility: { ...NO_ELIGIBILITY_SIGNALS, restricted_to: ["US"] } }),
      offer(),
      prefs,
    );
    expect(r).toMatchObject({ overall: 30, capped: true });
    expect(r.redFlags.map((f) => f.text)).toEqual(["US right to work required"]);
  });

  it("does not cap EU or Spain requirements for an EU-authorized owner", () => {
    expect(
      applyRules(
        model({ eligibility: { ...NO_ELIGIBILITY_SIGNALS, restricted_to: ["EU", "Spain"] } }),
        offer(),
        prefs,
      ).overall,
    ).toBe(88);
    expect(
      statedResidency(offer({ description: "US citizenship/visa not required. Will sponsor." })),
    ).toEqual([]);
  });

  it("flags and caps a stated rate below the minimum", () => {
    const hourly = applyRules(
      model(),
      offer({ compensation: { min: 4000, max: 5000, currency: "EUR", period: "hour" } }),
      prefs,
    );
    expect(hourly.overall).toBe(30);
    expect(hourly.redFlags.map((f) => f.text)).toContain(
      "Rate below minimum (≈50 EUR/h < 55 EUR/h)",
    );
    expect(
      rateBelowMinimum({ min: 30_000, max: 35_000, currency: "EUR", period: "day" }, prefs),
    ).toBe("Rate below minimum (350 EUR/day < 400 EUR/day)");
    // $135k–$300k a year ≈ $170/h: fine.
    expect(
      rateBelowMinimum(
        { min: 13_500_000, max: 30_000_000, currency: "USD", period: "year" },
        prefs,
      ),
    ).toBeNull();
    // Unknown rate is never treated as below minimum.
    expect(applyRules(model(), offer({ compensation: null }), prefs).capped).toBe(false);
  });

  it("flags leadership roles at companies above the target stage", () => {
    const big = applyRules(
      model({ is_leadership: true, company: { stage: "public", engineering_team_size: 400 } }),
      offer({ title: "CTO" }),
      prefs,
    );
    expect(big.redFlags.map((f) => f.text)).toContain("company stage above target");
    const seed = applyRules(
      model({ is_leadership: true, company: { stage: "seed", engineering_team_size: 6 } }),
      offer({ title: "CTO" }),
      prefs,
    );
    expect(seed.redFlags.map((f) => f.text)).not.toContain("company stage above target");
    // Team size from YC company data is used when the model has none.
    const yc = applyRules(
      model({ is_leadership: true }),
      offer({ companyMeta: { team_size: 120 } }),
      prefs,
    );
    expect(yc.redFlags.map((f) => f.text)).toContain("company stage above target");
  });

  it("classifies by the configured thresholds", () => {
    const t = { strong: 80, possible: 60 };
    expect([
      classify(85, t),
      classify(80, t),
      classify(79, t),
      classify(60, t),
      classify(59, t),
    ]).toEqual(["strong", "strong", "possible", "possible", "weak"]);
  });
});

describe("preferred regions", () => {
  const spain = {
    ...prefs,
    location: { ...prefs.location, preferred_regions: ["Spain"], preferred_bonus: 5 },
  };

  it("adds the bonus to a remote role open to Spain", () => {
    const r = applyRules(
      model({ overall: 74 }),
      offer({ location: "Remote", regions: ["Spain", "Portugal"] }),
      spain,
    );
    expect(r).toMatchObject({
      overall: 79,
      modelOverall: 74,
      regionBonus: 5,
      preferredRegion: "Spain",
      capped: false,
    });
  });

  it("classifies after the bonus and never goes above 100", () => {
    expect(
      applyRules(model({ overall: 77 }), offer({ location: "Madrid, Spain" }), spain),
    ).toMatchObject({ overall: 82, scoreClass: "strong" });
    expect(applyRules(model({ overall: 98 }), offer({ location: "Spain" }), spain).overall).toBe(
      100,
    );
  });

  it("gives no bonus to a capped offer or to other regions", () => {
    const capped = applyRules(
      model({ overall: 90, eligibility: { ...NO_ELIGIBILITY_SIGNALS, restricted_to: ["US"] } }),
      offer({ location: "Madrid, Spain" }),
      spain,
    );
    expect(capped).toMatchObject({ overall: 30, regionBonus: 0, preferredRegion: null });
    const other = applyRules(
      model({ overall: 74 }),
      offer({ location: "Remote (Germany)", regions: ["Germany"] }),
      spain,
    );
    expect(other).toMatchObject({ overall: 74, regionBonus: 0, preferredRegion: null });
  });
});

describe("red flags carry the offer's words (cited-generated-text D3)", () => {
  it("a right-to-work flag takes the eligibility quote the rule already has", () => {
    const r = applyRules(
      model({
        eligibility: {
          ...model().eligibility,
          restricted_to: ["US"],
          evidence: ["Must be authorized to work in the US"],
        },
      }),
      offer({ description: "Must be authorized to work in the US." }),
      prefs,
    );
    expect(r.redFlags).toContainEqual({
      text: "US right to work required",
      quote: "Must be authorized to work in the US",
    });
  });

  it("a model flag keeps its quote and rule-made flags without one have none", () => {
    const r = applyRules(
      model({ red_flags: [{ text: "On-call", quote: "on-call weekends" }] }),
      offer(),
      prefs,
    );
    expect(r.redFlags[0]).toEqual({ text: "On-call", quote: "on-call weekends" });
  });
});

describe("each rule flag quotes only its own place (cited-generated-text D3)", () => {
  it("gives the UK flag no quote when the only quote is about the US", () => {
    expect(quoteAbout(["Must be authorized to work in the US"], "UK")).toBeNull();
    expect(quoteAbout(["Must be authorized to work in the US"], "US")).toBe(
      "Must be authorized to work in the US",
    );
    expect(quoteAbout(["Based in Canada or the US"], "US/Canada")).toBe(
      "Based in Canada or the US",
    );
    expect(quoteAbout(["We serve business customers"], "US")).toBeNull();
  });
});
