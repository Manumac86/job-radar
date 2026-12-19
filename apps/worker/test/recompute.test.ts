import { normalizeRedFlags } from "@job-radar/core";
import {
  FakeLlmClient,
  LlmBudget,
  NO_ELIGIBILITY_SIGNALS,
  SCORING_VERSION,
  uniformSubScores,
  type ModelScore,
} from "@job-radar/core";
import { getOffer, llmUsageStore, scoreHistory, setScoreStatus, upsertSource } from "@job-radar/db";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ingestOffers } from "../src/ingest/pipeline";
import { Notifier } from "../src/notifier";
import { ScoringService, recomputeOnWeightChange } from "../src/scoring/service";
import { testContext } from "./helpers";

const withMustHaves = (): ModelScore => ({
  overall: 85,
  reasons: [],
  summary: "Fictional score with one missing must-have.",
  red_flags: [],
  service_lines: [],
  ...uniformSubScores(80),
  critical_requirements: [
    { requirement: "TypeScript", status: "met", evidence: "TypeScript" },
    { requirement: "Kubernetes in production", status: "missing", evidence: null },
  ],
  is_leadership: false,
  eligibility: { ...NO_ELIGIBILITY_SIGNALS },
  company: { stage: "unknown", engineering_team_size: null },
});

function setup() {
  const ctx = testContext();
  const notifier = new Notifier(ctx.db);
  const client = new FakeLlmClient([], () => withMustHaves());
  const budget = new LlmBudget(llmUsageStore(ctx.db), () => ({ scoring: 100, drafts: 1 }));
  const scoring = new ScoringService({
    db: ctx.db,
    profile: ctx.profile,
    client,
    budget,
    notifier,
  });
  upsertSource(ctx.db, { id: "ashby", type: "ashby", name: "Ashby", enabled: true });
  const ids = ingestOffers(
    ctx.db,
    "ashby",
    [0, 1].map((i) => ({
      sourceId: "ashby",
      externalId: `w${i}`,
      sourceUrl: `https://jobs.example.invalid/w${i}`,
      title: `Platform Engineer ${i}`,
      companyName: `Fictional ${i}`,
      remotePolicy: "remote" as const,
      description: "TypeScript and Kubernetes in production.",
    })),
    ctx.profile.get()!.preferences,
  ).newOfferIds;
  return { ...ctx, client, budget, scoring, ids };
}

const setWeights = (dir: string, weights: string) => {
  const file = join(dir, "preferences.yaml");
  writeFileSync(
    file,
    readFileSync(file, "utf8").replace(
      "likely_ineligible_penalty: 20",
      `likely_ineligible_penalty: 20\n  weights: ${weights}`,
    ),
  );
};

describe("recompute after a weight change (recruiter-lens-fit D4)", () => {
  it("raising the must-have weight changes the score with no scoring call", async () => {
    const s = setup();
    s.scoring.enqueue(s.ids);
    await s.scoring.idle();
    // Coverage 50, sub-scores 80: (25 × 50 + 75 × 80) ÷ 100 = 72.5 → 73.
    expect(getOffer(s.db, s.ids[0]!)?.score).toBe(73);
    const calls = s.client.requests.length;
    const used = s.budget.used("scoring");

    recomputeOnWeightChange(s.profile, s.scoring);
    setWeights(s.profile.status().dir, "{ critical: 100 }");
    s.profile.reload();

    // (100 × 50 + 75 × 80) ÷ 175 = 62.9 → 63.
    expect(getOffer(s.db, s.ids[0]!)?.score).toBe(63);
    expect(s.client.requests.length).toBe(calls);
    expect(s.budget.used("scoring")).toBe(used);
    const history = scoreHistory(s.db, s.ids[0]!);
    expect(history.map((h) => [h.model, h.overall])).toEqual([
      ["recompute", 63],
      ["haiku", 73],
    ]);
    expect(history[0]).toMatchObject({
      scoringVersion: SCORING_VERSION,
      modelOverall: 85,
      criticalCoverage: 50,
      weights: expect.objectContaining({ critical: 100 }),
      redFlags: [{ text: "Missing: Kubernetes in production", quote: null }],
    });
  });

  it("does nothing when the weights did not change, and skips older scores", async () => {
    const s = setup();
    s.scoring.enqueue([s.ids[0]!]);
    await s.scoring.idle();
    recomputeOnWeightChange(s.profile, s.scoring);
    s.profile.reload();
    expect(scoreHistory(s.db, s.ids[0]!)).toHaveLength(1);
    // The second offer was never scored: nothing to recompute.
    expect(s.scoring.recomputeWeights()).toBe(1);
    expect(scoreHistory(s.db, s.ids[1]!)).toHaveLength(0);
  });
});

describe("recompute keeps the queue and follows weights saved while stopped", () => {
  it("leaves offers awaiting a score or failed as they are", async () => {
    const s = setup();
    s.scoring.enqueue(s.ids);
    await s.scoring.idle();
    setScoreStatus(s.db, s.ids[0]!, "awaiting_score");
    setScoreStatus(s.db, s.ids[1]!, "scoring_failed", "Model output failed validation twice");
    setWeights(s.profile.status().dir, "{ critical: 100 }");
    s.profile.reload();
    expect(s.scoring.recomputeWeights()).toBe(0);
    expect(getOffer(s.db, s.ids[0]!)?.scoreStatus).toBe("awaiting_score");
    expect(getOffer(s.db, s.ids[1]!)).toMatchObject({
      scoreStatus: "scoring_failed",
      scoreError: "Model output failed validation twice",
    });
  });

  it("recomputes at start the scores made with other weights, and only those", async () => {
    const s = setup();
    s.scoring.enqueue(s.ids);
    await s.scoring.idle();
    // The owner changes the weights while the worker is stopped.
    setWeights(s.profile.status().dir, "{ critical: 100 }");
    s.profile.reload();
    // The worker starts: the profile is loaded, then the hook is wired.
    recomputeOnWeightChange(s.profile, s.scoring);
    expect(getOffer(s.db, s.ids[0]!)?.score).toBe(63);
    expect(scoreHistory(s.db, s.ids[0]!)[0]?.model).toBe("recompute");
    // Already up to date: nothing more.
    expect(s.scoring.recomputeWeights({ onlyStale: true })).toBe(0);
  });

  it("decides the rule flags again instead of keeping old ones", async () => {
    const s = setup();
    s.scoring.enqueue([s.ids[0]!]);
    await s.scoring.idle();
    s.db.$client
      .prepare("update scores set red_flags = ? where offer_id = ?")
      .run(
        JSON.stringify(["Likely US/Canada only", "Missing: Kubernetes in production", "Thin team"]),
        s.ids[0],
      );
    setWeights(s.profile.status().dir, "{ critical: 100 }");
    s.profile.reload();
    s.scoring.recomputeWeights();
    expect(
      normalizeRedFlags(scoreHistory(s.db, s.ids[0]!)[0]?.redFlags).map((f) => f.text),
    ).toEqual(["Thin team", "Missing: Kubernetes in production"]);
  });
});
