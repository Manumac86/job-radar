import { describe, expect, it } from "vitest";
import {
  applyRules,
  homeCountryOf,
  marketOf,
  modelScoreSchema,
  NO_ELIGIBILITY_SIGNALS,
  quotedEvidence,
  statedResidency,
  statedSponsorship,
  type EligibilitySignals,
  type ModelScore,
  type Preferences,
  type RuleInput,
  uniformSubScores,
} from "../src/index";
import { loadSeedProfile } from "./seed-profile";

const seed = loadSeedProfile().preferences;
/** EU/EEA right to work, not open to sponsorship (the example profile). */
const prefs: Preferences = seed;
const open: Preferences = { ...seed, owner: { ...seed.owner, open_to_sponsorship: true } };

const model = (signals: Partial<EligibilitySignals> = {}, overall = 78): ModelScore => ({
  overall,
  summary: "Strong overlap with your TypeScript and React work.",
  reasons: [],
  red_flags: [],
  service_lines: [],
  ...uniformSubScores(overall),
  is_leadership: false,
  eligibility: { ...NO_ELIGIBILITY_SIGNALS, ...signals },
  company: { stage: "unknown", engineering_team_size: null },
});

const offer = (overrides: Partial<RuleInput> = {}): RuleInput => ({
  title: "Senior Engineer",
  location: "Remote",
  regions: [],
  description: "Build the product.",
  compensation: null,
  companyMeta: {},
  ...overrides,
});

describe("eligibility signals schema (2.1)", () => {
  it("rejects v1-shaped eligibility and extra fields", () => {
    const v2 = model();
    expect(modelScoreSchema.safeParse(v2).success).toBe(true);
    const v1 = { ...v2, eligibility: { restricted_to: [], owner_eligible: true } };
    expect(modelScoreSchema.safeParse(v1).success).toBe(false);
    const extra = { ...v2, eligibility: { ...v2.eligibility, verdict: "ok" } };
    expect(modelScoreSchema.safeParse(extra).success).toBe(false);
  });
});

describe("evidence is only quoted (2.2)", () => {
  it("keeps a quote found in the offer and drops an invented one", () => {
    const text =
      "We hire across Europe.\nRemote within   Europe, CET ±2 hours.\nVisa sponsorship available.";
    expect(
      quotedEvidence(
        ["remote within Europe, CET ±2 hours.", "We sponsor visas for everyone in the US."],
        text,
      ),
    ).toEqual(["remote within Europe, CET ±2 hours."]);
  });

  it("keeps the signals when evidence is dropped", () => {
    const r = applyRules(
      model({ remote_scope: "regions", remote_regions: ["Europe"], evidence: ["Made up."] }),
      offer({ description: "Remote within Europe, CET ±2 hours." }),
      prefs,
    );
    expect(r.evidence).toEqual([]);
    expect(r.eligibility).toBe("eligible");
  });
});

describe("stated requirements and sponsorship (2.3)", () => {
  const uk = offer({ description: "You must have the right to work in the UK." });
  const ukSponsor = offer({
    description: "You must have the right to work in the UK. Visa sponsorship available.",
  });
  const us = offer({ description: "Candidates must be authorized to work in the US." });
  const usSponsor = offer({
    description: "Candidates must be authorized to work in the US. We will sponsor visas.",
  });

  it("finds the requirement whether or not sponsorship is offered", () => {
    expect(statedResidency(uk)).toEqual(["UK"]);
    expect(statedResidency(ukSponsor)).toEqual(["UK"]);
    expect(statedResidency(us)).toEqual(["US"]);
    expect(statedResidency(usSponsor)).toEqual(["US"]);
  });

  it("reads sponsorship and relocation for any place", () => {
    expect(statedSponsorship(ukSponsor.description)).toEqual({
      sponsorship: "offered",
      relocation: "not_stated",
    });
    expect(statedSponsorship(usSponsor.description).sponsorship).toBe("offered");
    expect(statedSponsorship("We are unable to sponsor visas.").sponsorship).toBe("refused");
    expect(statedSponsorship("Visa sponsorship is not available.").sponsorship).toBe("refused");
    expect(statedSponsorship("We offer a relocation package.")).toEqual({
      sponsorship: "not_stated",
      relocation: "offered",
    });
  });

  it("reads negated relocation and refused sponsorship as refusals", () => {
    expect(statedSponsorship("We cannot offer visa sponsorship or relocation support.")).toEqual({
      sponsorship: "refused",
      relocation: "refused",
    });
    expect(
      statedSponsorship("Relocation assistance is not available for this role.").relocation,
    ).toBe("refused");
    expect(statedSponsorship("No relocation package.").relocation).toBe("refused");
  });

  it("a refusal is never lifted, even with London preferred and an open owner", () => {
    const londonOpen: Preferences = {
      ...open,
      location: { ...open.location, preferred_regions: ["London"], preferred_bonus: 5 },
    };
    const r = applyRules(
      model({ restricted_to: ["UK"], relocation_support: true }, 80),
      offer({
        location: "London, UK (hybrid)",
        description:
          "Hybrid in London. You must have the right to work in the UK. We cannot offer visa sponsorship or relocation support.",
      }),
      londonOpen,
    );
    expect(r).toMatchObject({ overall: 30, eligibility: "not_eligible", regionBonus: 0 });
    expect(r.redFlags.map((f) => f.text)).toContain("UK right to work required");
    // Relocation help alone does not lift a requirement the offer will not sponsor.
    const reloc = applyRules(
      model({ restricted_to: ["UK"], sponsorship: "refused", relocation_support: true }, 80),
      offer({ description: "Right to work in the UK required. We offer a relocation package." }),
      londonOpen,
    );
    expect(reloc.eligibility).toBe("not_eligible");
  });

  it("finds wider right-to-work phrasings", () => {
    expect(
      statedResidency(
        offer({ description: "You must hold the right to work in the United Kingdom." }),
      ),
    ).toEqual(["UK"]);
    expect(
      statedResidency(offer({ description: "Applicants must be eligible to work in Canada." })),
    ).toEqual(["Canada"]);
  });

  it("lifts the requirement for every place when the owner is open to it", () => {
    expect(applyRules(model(), ukSponsor, open).eligibility).toBe("sponsorship_available");
    expect(applyRules(model(), usSponsor, open).eligibility).toBe("sponsorship_available");
    expect(applyRules(model(), uk, open).eligibility).toBe("not_eligible");
  });
});

describe("rule order (2.4, job-scoring delta scenarios)", () => {
  it("US-only role: capped with the right-to-work flag", () => {
    const r = applyRules(
      model({ restricted_to: ["US"] }, 88),
      offer({ description: "Must be authorized to work in the United States." }),
      prefs,
    );
    expect(r).toMatchObject({
      overall: 30,
      capped: true,
      capReason: "right_to_work",
      eligibility: "not_eligible",
    });
    expect(r.redFlags.map((f) => f.text)).toContain("US right to work required");
  });

  it("UK role with sponsorship, owner open: not capped, sponsorship available", () => {
    const r = applyRules(
      model({ restricted_to: ["UK"], sponsorship: "offered" }, 78),
      offer({ description: "Right to work in the UK required; visa sponsorship available." }),
      open,
    );
    expect(r).toMatchObject({
      overall: 78,
      capped: false,
      capReason: null,
      eligibility: "sponsorship_available",
    });
  });

  it("sponsorship offered but the owner is not open to it: capped", () => {
    const r = applyRules(
      model({ restricted_to: ["UK"], sponsorship: "offered" }, 78),
      offer({ description: "Right to work in the UK required; visa sponsorship available." }),
      prefs,
    );
    expect(r).toMatchObject({ overall: 30, eligibility: "not_eligible" });
    expect(r.redFlags.map((f) => f.text)).toContain("UK right to work required");
  });

  it("EU requirement the owner meets: no cap", () => {
    const r = applyRules(model({ restricted_to: ["EU"] }), offer(), prefs);
    expect(r).toMatchObject({ overall: 78, capped: false, eligibility: "eligible" });
  });

  it("remote role located in the US: penalty and flag, not capped", () => {
    const r = applyRules(
      model({ job_countries: ["United States"] }, 78),
      offer({ location: "San Francisco, CA" }),
      prefs,
    );
    expect(r).toMatchObject({
      overall: 58,
      modelOverall: 78,
      capped: false,
      eligibility: "likely_not_eligible",
      eligibilityPenalty: 20,
      scoreClass: "weak",
    });
    expect(r.redFlags.map((f) => f.text)).toContain("Likely US/Canada only");
  });

  it("remote role open worldwide: no penalty", () => {
    const r = applyRules(
      model({ job_countries: ["United States"], remote_scope: "worldwide" }, 78),
      offer({ location: "New York", description: "We hire anywhere." }),
      prefs,
    );
    expect(r).toMatchObject({ overall: 78, eligibility: "eligible" });
  });

  it("remote role open to EMEA: eligible", () => {
    const r = applyRules(
      model({ job_countries: ["UK"], remote_scope: "regions", remote_regions: ["EMEA"] }),
      offer({ location: "Remote, EMEA" }),
      prefs,
    );
    expect(r.eligibility).toBe("eligible");
  });

  it("penalty set to 0: score kept, status and flag shown", () => {
    const zero = { ...prefs, scoring: { ...prefs.scoring, likely_ineligible_penalty: 0 } };
    const r = applyRules(model({ job_countries: ["US"] }, 78), offer(), zero);
    expect(r).toMatchObject({ overall: 78, eligibility: "likely_not_eligible" });
    expect(r.redFlags.map((f) => f.text)).toContain("Likely US/Canada only");
  });

  it("the penalty never applies to a capped offer", () => {
    const r = applyRules(
      model({ restricted_to: ["US"], job_countries: ["US"] }, 88),
      offer(),
      prefs,
    );
    expect(r).toMatchObject({ overall: 30, eligibilityPenalty: 0, eligibility: "not_eligible" });
    expect(r.redFlags.map((f) => f.text)).not.toContain("Likely US/Canada only");
  });

  describe("London as a preferred region", () => {
    const london = (p: Preferences): Preferences => ({
      ...p,
      location: { ...p.location, preferred_regions: ["London"], preferred_bonus: 5 },
    });

    it("without relocation: no bonus", () => {
      const r = applyRules(
        model({ job_countries: ["United Kingdom"] }, 78),
        offer({ location: "London, UK (hybrid)" }),
        london(open),
      );
      expect(r).toMatchObject({ regionBonus: 0, eligibility: "likely_not_eligible", overall: 58 });
    });

    it("with relocation support and an owner open to it: bonus, sponsorship available", () => {
      const r = applyRules(
        model({ job_countries: ["United Kingdom"], relocation_support: true }, 78),
        offer({ location: "London, UK (hybrid)", description: "We support your relocation." }),
        london(open),
      );
      expect(r).toMatchObject({
        regionBonus: 5,
        preferredRegion: "London",
        overall: 83,
        eligibility: "sponsorship_available",
      });
    });
  });

  it("a rate-capped offer located in the US keeps the status but takes no penalty", () => {
    const r = applyRules(
      model({ job_countries: ["US"] }, 88),
      offer({ compensation: { min: 1000, max: 2000, currency: "EUR", period: "hour" } }),
      prefs,
    );
    expect(r).toMatchObject({
      overall: 30,
      capReason: "rate",
      eligibility: "likely_not_eligible",
      eligibilityPenalty: 0,
    });
  });

  it("a rate cap records its reason first", () => {
    const r = applyRules(
      model({ restricted_to: ["US"] }, 88),
      offer({ compensation: { min: 1000, max: 2000, currency: "EUR", period: "hour" } }),
      prefs,
    );
    expect(r).toMatchObject({ overall: 30, capReason: "rate", eligibility: "not_eligible" });
  });
});

describe("market of an offer (2.5)", () => {
  const spainHome = homeCountryOf("Madrid, Spain");
  const m = (s: Partial<EligibilitySignals>) =>
    marketOf({ ...NO_ELIGIBILITY_SIGNALS, ...s }, spainHome);

  it("resolves the home country from the base location", () => {
    expect(spainHome).toBe("Spain");
    expect(homeCountryOf("Lisbon, Portugal")).toBe("Portugal");
  });

  it("classifies by the job's country", () => {
    expect(m({ job_countries: ["Spain"] })).toBe("home");
    expect(m({ job_countries: ["United Kingdom"] })).toBe("uk");
    expect(m({ job_countries: ["Canada"] })).toBe("us_canada");
    expect(m({ job_countries: ["Germany"] })).toBe("rest_of_europe");
    expect(m({ job_countries: ["India"] })).toBe("other");
  });

  it("uses the remote scope when no country is named", () => {
    expect(m({ remote_scope: "worldwide" })).toBe("worldwide");
    expect(m({})).toBe("unknown");
  });

  it("is stored with every rules result", () => {
    const valencia = applyRules(
      model({ job_countries: ["Spain"] }),
      offer({ location: "Valencia" }),
      { ...prefs, owner: { ...prefs.owner, base_location: "Madrid, Spain" } },
    );
    expect(valencia).toMatchObject({ market: "home", eligibility: "eligible" });
  });
});
