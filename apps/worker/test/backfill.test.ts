import {
  FakeLlmClient,
  LlmBudget,
  NO_ELIGIBILITY_SIGNALS,
  SCORING_VERSION,
  type ModelScore,
  uniformSubScores,
} from "@job-radar/core";
import {
  createApplication,
  getOffer,
  listNotifications,
  llmUsageStore,
  recordScore,
  scoreHistory,
  upsertSource,
  type Db,
} from "@job-radar/db";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { ingestOffers } from "../src/ingest/pipeline";
import { Notifier } from "../src/notifier";
import { runBackfillCli } from "../src/scoring/backfill-cli";
import { ScoringService } from "../src/scoring/service";
import { testContext } from "./helpers";

const fresh = (overall = 90): ModelScore => ({
  overall,
  reasons: [],
  summary: "Strong overlap with your TypeScript and agent work.",
  red_flags: [],
  service_lines: [],
  ...uniformSubScores(overall),
  is_leadership: false,
  eligibility: { ...NO_ELIGIBILITY_SIGNALS, job_countries: ["Portugal"] },
  company: { stage: "unknown", engineering_team_size: null },
});

/** A version-1 score, as left by Job Radar before work-eligibility. */
function oldScore(db: Db, offerId: number, overall: number) {
  recordScore(db, {
    offerId,
    overall,
    modelOverall: overall,
    skillsFit: 70,
    seniorityFit: 70,
    rateFit: 50,
    locationFit: 70,
    engagementFit: 70,
    scoreClass: overall >= 80 ? "strong" : overall >= 60 ? "possible" : "weak",
    rationale: "Scored before eligibility existed.",
    model: "haiku",
    createdAt: new Date("2026-11-20T10:00:00Z"),
  });
}

function setup() {
  const ctx = testContext();
  let now = new Date("2026-12-01T10:00:00Z");
  const clock = () => now;
  const notifier = new Notifier(ctx.db);
  const client = new FakeLlmClient([], () => fresh());
  const budget = new LlmBudget(
    llmUsageStore(ctx.db),
    () => ({ scoring: 4, drafts: 1 }),
    undefined,
    clock,
  );
  const service = () => {
    const scoring = new ScoringService({
      db: ctx.db,
      profile: ctx.profile,
      client,
      budget,
      notifier,
      now: clock,
    });
    const alerts: number[] = [];
    scoring.onScored((offer, score) => {
      if (score.scoreClass === "strong") alerts.push(offer.id);
    });
    return { scoring, alerts };
  };
  upsertSource(ctx.db, { id: "ashby", type: "ashby", name: "Ashby", enabled: true });
  const ids = ingestOffers(
    ctx.db,
    "ashby",
    Array.from({ length: 6 }, (_, i) => ({
      sourceId: "ashby",
      externalId: `b${i}`,
      sourceUrl: `https://jobs.example.invalid/b${i}`,
      title: `AI Engineer ${i}`,
      companyName: `Fictional ${i}`,
      remotePolicy: "remote" as const,
      description: "Agentic RAG with TypeScript.",
    })),
    ctx.profile.get()!.preferences,
  ).newOfferIds;
  // Old scores 60..65; the first offer (lowest score) has an application.
  ids.forEach((id, i) => oldScore(ctx.db, id, 60 + i));
  createApplication(ctx.db, { offerId: ids[0]! });
  return {
    ...ctx,
    ids,
    service,
    client,
    advance: (ms: number) => {
      now = new Date(now.getTime() + ms);
    },
  };
}

const version = (db: Db, id: number) => scoreHistory(db, id)[0]!.scoringVersion;

describe("eligibility backfill (work-eligibility D6)", () => {
  it("rescores within the daily cap, applied first, and sends no alert", async () => {
    const s = setup();
    const { scoring, alerts } = s.service();
    expect(scoring.backfill()).toEqual({ applied: 1, open: 5 });
    await scoring.idle();
    const rescored = s.ids.filter((id) => version(s.db, id) === SCORING_VERSION);
    expect(rescored).toHaveLength(4);
    // The applied offer first, then open offers by score: 65, 64, 63.
    expect(rescored.sort()).toEqual([s.ids[0], s.ids[3], s.ids[4], s.ids[5]].sort());
    expect(getOffer(s.db, s.ids[1]!)?.scoreStatus).toBe("awaiting_score");
    expect(scoring.isPaused()).toBe(true);

    // The next day the rest is scored.
    s.advance(24 * 3600_000);
    expect(scoring.sweep()).toBe(2);
    await scoring.idle();
    expect(s.ids.every((id) => version(s.db, id) === SCORING_VERSION)).toBe(true);
    // Scores of 90 are strong, but no alert went out, and old scores stay in history.
    expect(alerts).toEqual([]);
    expect(listNotifications(s.db).filter((n) => n.kind !== "llm_cap_reached")).toEqual([]);
    expect(scoreHistory(s.db, s.ids[0]!)).toHaveLength(2);
    expect(getOffer(s.db, s.ids[0]!)).toMatchObject({ score: 90, eligibility: "eligible" });
  });

  it("resumes after a restart, still without alerts", async () => {
    const s = setup();
    const first = s.service();
    first.scoring.backfill();
    await first.scoring.idle();
    // The worker restarts the next day: a new service picks up what is left.
    s.advance(24 * 3600_000);
    const second = s.service();
    expect(second.scoring.sweep()).toBe(2);
    await second.scoring.idle();
    expect(s.ids.every((id) => version(s.db, id) === SCORING_VERSION)).toBe(true);
    expect([...first.alerts, ...second.alerts]).toEqual([]);
  });

  it("the next sweep scores a new offer before the rest of the backfill, with its alert", async () => {
    const s = setup();
    const { scoring, alerts } = s.service();
    scoring.backfill();
    await scoring.idle();
    // A new offer arrives while the cap is used up, so it waits as "awaiting score" too.
    const [newId] = ingestOffers(
      s.db,
      "ashby",
      [
        {
          sourceId: "ashby",
          externalId: "new",
          sourceUrl: "https://jobs.example.invalid/new",
          title: "AI Engineer new",
          companyName: "Fictional new",
          remotePolicy: "remote" as const,
          description: "Agentic RAG with TypeScript.",
        },
      ],
      s.profile.get()!.preferences,
    ).newOfferIds;
    s.advance(24 * 3600_000);
    expect(scoring.sweep()).toBe(3);
    await scoring.idle();
    expect(s.client.requests.at(-3)!.prompt).toContain("AI Engineer new");
    expect(getOffer(s.db, newId!)?.scoreStatus).toBe("scored");
    expect(alerts).toEqual([newId]);
  });

  it("is started from the worker route", async () => {
    const s = setup();
    const { scoring } = s.service();
    const app = createApp({ db: s.db, profile: s.profile, scoring });
    const res = await request(app).post("/scoring/backfill").expect(202);
    expect(res.body).toEqual({ queued: 6, applied: 1, open: 5 });
    await scoring.idle();
  });
});

describe("backfill:eligibility command", () => {
  it("asks the running worker first", async () => {
    const s = setup();
    const lines: string[] = [];
    const r = await runBackfillCli({
      db: () => s.db,
      workerUrl: "http://127.0.0.1:4999",
      fetch: (async () =>
        new Response(JSON.stringify({ queued: 6, applied: 1, open: 5 }), {
          status: 202,
        })) as typeof fetch,
      print: (l) => lines.push(l),
    });
    expect(r).toEqual({ queued: 6 });
    expect(lines[0]).toMatch(/^Worker queued 6 offers: 1 with an application, then 5 open/);
    expect(getOffer(s.db, s.ids[0]!)?.scoreStatus).toBe("scored");
  });

  it("reports an error from a running worker and writes nothing", async () => {
    const s = setup();
    const lines: string[] = [];
    const r = await runBackfillCli({
      db: () => s.db,
      workerUrl: "http://127.0.0.1:4999",
      fetch: (async () =>
        new Response(JSON.stringify({ error: "Profile is invalid; fix it first" }), {
          status: 409,
        })) as typeof fetch,
      print: (l) => lines.push(l),
    });
    expect(r).toEqual({ queued: 0, error: "Profile is invalid; fix it first" });
    expect(lines).toEqual(["The worker refused the rescore: Profile is invalid; fix it first"]);
    expect(s.ids.every((id) => getOffer(s.db, id)?.scoreStatus === "scored")).toBe(true);
  });

  it("marks the offers in the database when no worker answers", async () => {
    const s = setup();
    const lines: string[] = [];
    const r = await runBackfillCli({
      db: () => s.db,
      workerUrl: "http://127.0.0.1:4999",
      fetch: (async () => {
        throw new Error("connect ECONNREFUSED");
      }) as typeof fetch,
      print: (l) => lines.push(l),
    });
    expect(r).toEqual({ queued: 6 });
    expect(s.ids.every((id) => getOffer(s.db, id)?.scoreStatus === "awaiting_score")).toBe(true);
    expect(lines[0]).toMatch(/Worker not reachable .* Marked 6 offers/);
  });
});
