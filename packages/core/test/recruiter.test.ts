import { describe, expect, it } from "vitest";
import {
  applyRules,
  checkCvEvidence,
  criticalCoverage,
  DEFAULT_SCORE_WEIGHTS,
  modelScoreSchema,
  NO_ELIGIBILITY_SIGNALS,
  parsePreferences,
  SCORING_SYSTEM,
  uniformSubScores,
  type CriticalRequirement,
  type ModelScore,
  type RuleInput,
} from "../src/index";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadSeedProfile } from "./seed-profile";

const profile = loadSeedProfile();
const prefs = profile.preferences;
const seedPrefs = readFileSync(
  join(import.meta.dirname, "..", "..", "..", "profile-seed", "preferences.yaml"),
  "utf8",
);

const req = (
  requirement: string,
  status: CriticalRequirement["status"],
  evidence: string | null = null,
): CriticalRequirement => ({ requirement, status, evidence });

const model = (extra: Partial<ModelScore> = {}): ModelScore => ({
  overall: 80,
  summary: "Solid overlap with your TypeScript platform work.",
  reasons: [],
  red_flags: [],
  service_lines: [],
  ...uniformSubScores(80),
  is_leadership: false,
  eligibility: { ...NO_ELIGIBILITY_SIGNALS },
  company: { stage: "unknown", engineering_team_size: null },
  ...extra,
});

const offer = (extra: Partial<RuleInput> = {}): RuleInput => ({
  title: "Senior Platform Engineer",
  location: "Remote (Europe)",
  regions: [],
  description: "Build the platform.",
  compensation: null,
  companyMeta: {},
  ...extra,
});

describe("recruiter-lens schema and prompt (1.1)", () => {
  it("rejects a 9th must-have and a missing sub-score", () => {
    expect(modelScoreSchema.safeParse(model()).success).toBe(true);
    const nine = Array.from({ length: 9 }, (_, i) => req(`Skill ${i}`, "met", "TypeScript"));
    expect(modelScoreSchema.safeParse(model({ critical_requirements: nine })).success).toBe(false);
    const { transferable_fit: _t, ...noTransferable } = model();
    expect(modelScoreSchema.safeParse(noTransferable).success).toBe(false);
  });

  it("tells the model what a must-have is", () => {
    const line = SCORING_SYSTEM.split("\n").find((l) => l.startsWith("Recruiter lens:"));
    expect(line).toMatchSnapshot();
  });
});

describe("score weights preference (1.2)", () => {
  it("uses Job Radar's defaults when absent", () => {
    const r = parsePreferences(seedPrefs);
    if (!r.ok) throw new Error(r.errors.join("\n"));
    expect(r.value.scoring.weights).toEqual(DEFAULT_SCORE_WEIGHTS);
    expect(Object.values(DEFAULT_SCORE_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("refuses all weights at 0 and a weight above 100", () => {
    const zero = Object.keys(DEFAULT_SCORE_WEIGHTS)
      .map((k) => `${k}: 0`)
      .join(", ");
    const allZero = parsePreferences(
      seedPrefs.replace(
        "likely_ineligible_penalty: 20",
        `likely_ineligible_penalty: 20\n  weights: { ${zero} }`,
      ),
    );
    expect(allZero.ok).toBe(false);
    if (!allZero.ok) expect(allZero.errors.join("\n")).toMatch(/scoring\.weights/);
    const high = parsePreferences(
      seedPrefs.replace(
        "likely_ineligible_penalty: 20",
        "likely_ineligible_penalty: 20\n  weights: { skills: 120 }",
      ),
    );
    expect(high.ok).toBe(false);
  });
});

describe("CV evidence and coverage (1.3)", () => {
  it("four must-haves with one missing give 75", () => {
    expect(
      criticalCoverage(
        [
          req("A", "met"),
          req("B", "met"),
          req("C", "met"),
          req("Kubernetes in production", "missing"),
        ],
        90,
      ),
    ).toBe(75);
    expect(criticalCoverage([req("A", "met"), req("B", "partial")], 90)).toBe(75);
  });

  it("stores a must-have with evidence not in the CV as partly met, without evidence", () => {
    const cvWord = profile.cv.match(/TypeScript/)?.[0] ?? "TypeScript";
    const checked = checkCvEvidence(
      [
        req("TypeScript", "met", cvWord.toLowerCase()),
        req("Kubernetes in production", "met", "Ran Kubernetes clusters for 10 years"),
        req("Go", "missing", "anything"),
      ],
      profile.cv,
    );
    expect(checked).toEqual([
      req("TypeScript", "met", cvWord.toLowerCase()),
      req("Kubernetes in production", "partial", null),
      req("Go", "missing", null),
    ]);
  });

  it("with no must-haves, coverage is the skills sub-score", () => {
    expect(criticalCoverage([], 64)).toBe(64);
  });
});

describe("weighted overall (1.4)", () => {
  it("default weights: every sub-score 80 and coverage 40 give a weighted mean below 80", () => {
    const r = applyRules(
      model({
        overall: 82,
        critical_requirements: [
          req("A", "met", "x"),
          req("B", "missing"),
          req("C", "partial"),
          req("D", "missing"),
          req("E", "met", "x"),
        ],
      }),
      offer(),
      prefs,
    );
    // Coverage = 100 × (2 + 0.5) ÷ 5 = 50; overall = (25 × 50 + 75 × 80) ÷ 100 = 72.5 → 73.
    expect(r).toMatchObject({
      criticalCoverage: 50,
      baseOverall: 73,
      overall: 73,
      modelOverall: 82,
    });
    expect(r.redFlags.map((f) => f.text)).toEqual(
      expect.arrayContaining(["Missing: B", "Missing: D"]),
    );
    expect(r.weights).toEqual(DEFAULT_SCORE_WEIGHTS);
  });

  it("the spec example: sub-scores 80, coverage 40", () => {
    const items = [
      req("A", "met", "x"),
      req("B", "missing"),
      req("C", "missing"),
      req("D", "partial"),
      req("E", "partial"),
    ];
    const r = applyRules(model({ critical_requirements: items }), offer(), prefs);
    expect(r.criticalCoverage).toBe(40);
    expect(r.overall).toBe(70);
    expect(r.overall).toBeLessThan(80);
  });

  it("the cap still wins over a weighted 85", () => {
    const r = applyRules(
      model({
        ...uniformSubScores(85),
        overall: 85,
        eligibility: { ...NO_ELIGIBILITY_SIGNALS, restricted_to: ["UK"] },
      }),
      offer(),
      prefs,
    );
    expect(r).toMatchObject({ baseOverall: 85, overall: 30, capReason: "right_to_work" });
  });

  it("follows the owner's weights", () => {
    const onlyCritical = {
      ...prefs,
      scoring: {
        ...prefs.scoring,
        weights: {
          ...DEFAULT_SCORE_WEIGHTS,
          critical: 100,
          skills: 0,
          seniority: 0,
          transferable: 0,
          domain: 0,
          location: 0,
          engagement: 0,
          rate: 0,
        },
      },
    };
    const r = applyRules(
      model({ critical_requirements: [req("A", "met", "x"), req("B", "missing")] }),
      offer(),
      onlyCritical,
    );
    expect(r.overall).toBe(50);
  });
});
