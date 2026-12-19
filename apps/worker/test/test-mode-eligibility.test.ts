import { describe, expect, it } from "vitest";
import {
  applyRules,
  buildScoringPrompt,
  type OfferForLlm,
  type Preferences,
  uniformSubScores,
} from "@job-radar/core";
import { testModeEligibility, testModeRequirements } from "../src/test-mode";
import { loadProfile } from "@job-radar/core";
import { seedDir } from "./helpers";

const loaded = loadProfile(seedDir);
if (!loaded.ok) throw new Error(loaded.errors.join("\n"));
const profile = loaded.profile;
const open: Preferences = {
  ...profile.preferences,
  owner: { ...profile.preferences.owner, open_to_sponsorship: true },
};

const fictional = (location: string, description: string): OfferForLlm => ({
  title: "Senior Engineer",
  companyName: "Fictional Co",
  companyWebsite: null,
  location,
  remotePolicy: "remote",
  regions: [],
  engagementType: "full-time",
  compensation: null,
  skills: [],
  companyMeta: {},
  description,
  sourceUrl: "https://example.test/job",
});

function statusOf(offer: OfferForLlm, prefs: Preferences) {
  const eligibility = testModeEligibility(
    buildScoringPrompt({ ...profile, preferences: prefs }, offer),
  );
  const model = {
    overall: 80,
    summary: "Test-mode score for a fictional offer.",
    reasons: [],
    red_flags: [],
    service_lines: [],
    ...uniformSubScores(80),
    is_leadership: false,
    eligibility,
    company: { stage: "unknown" as const, engineering_team_size: null },
  };
  return { eligibility, final: applyRules(model, { ...offer, regions: [] }, prefs) };
}

describe("test-mode eligibility fixtures (work-eligibility 2.6)", () => {
  it("eligible: a remote role in Europe", () => {
    expect(statusOf(fictional("Remote (Europe)", "Build agents."), open).final.eligibility).toBe(
      "eligible",
    );
  });

  it("sponsorship available: UK role that sponsors visas", () => {
    const r = statusOf(
      fictional("London, UK", "You need the right to work in the UK. Visa sponsorship available."),
      open,
    );
    expect(r.final.eligibility).toBe("sponsorship_available");
    expect(r.final.evidence).toEqual([
      "Visa sponsorship available.",
      "You need the right to work in the UK.",
    ]);
  });

  it("likely not eligible: remote role located in San Francisco", () => {
    expect(statusOf(fictional("San Francisco, CA", "Build agents."), open).final).toMatchObject({
      eligibility: "likely_not_eligible",
      market: "us_canada",
    });
  });

  it("not eligible: UK right to work required, no sponsorship", () => {
    const r = statusOf(fictional("London, UK", "You need the right to work in the UK."), open);
    expect(r.final).toMatchObject({ eligibility: "not_eligible", overall: 30 });
  });
});

describe("test-mode must-haves (recruiter-lens-fit 1.5)", () => {
  it("keeps the usual 84 and lowers it when Kubernetes is required but missing", async () => {
    const prompt = (d: string) => buildScoringPrompt(profile, fictional("Remote (Europe)", d));
    expect(testModeRequirements(prompt("TypeScript."))).toEqual([
      { requirement: "TypeScript", status: "met", evidence: "TypeScript" },
    ]);
    expect(testModeRequirements(prompt("Kubernetes in production required."))).toHaveLength(2);
  });
});
