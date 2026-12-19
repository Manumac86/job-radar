import { cpSync } from "node:fs";
import { join } from "node:path";
import { FakeLlmClient, LlmBudget } from "@job-radar/core";
import {
  createApplication,
  llmUsageStore,
  moveStage,
  storySuggestionsFor,
  upsertSource,
} from "@job-radar/db";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { DraftService } from "../src/drafts/service";
import { ingestOffers } from "../src/ingest/pipeline";
import { PrepService } from "../src/pipeline/prep";
import { tempProfileDir, testContext } from "./helpers";

const seedDir = join(import.meta.dirname, "..", "..", "..", "profile-seed");

function setup(responses: unknown[], withBank = true) {
  const dir = tempProfileDir();
  if (withBank) cpSync(join(seedDir, "interview.yaml"), join(dir, "interview.yaml"));
  const ctx = testContext(dir);
  const client = new FakeLlmClient(responses);
  const budget = new LlmBudget(llmUsageStore(ctx.db), () => ({ scoring: 100, drafts: 1 }));
  const drafts = new DraftService({ db: ctx.db, profile: ctx.profile, client, budget });
  upsertSource(ctx.db, { id: "ashby", type: "ashby", name: "Ashby" });
  const [offerId] = ingestOffers(
    ctx.db,
    "ashby",
    [
      {
        sourceId: "ashby",
        externalId: "s-1",
        sourceUrl: "https://jobs.example.invalid/s-1",
        title: "Senior Frontend Engineer",
        companyName: "Contoso",
        remotePolicy: "remote",
        description: "Lead a platform migration to Next.js.",
      },
    ],
    ctx.profile.get()!.preferences,
  ).newOfferIds;
  return { ctx, client, offerId: offerId ?? 0, app: createApp({ ...ctx, drafts }) };
}

const reply = {
  suggestions: [
    { story_id: "monolith-migration", requirement: "Lead a platform migration", cv_line: null },
  ],
};

describe("story suggestions in the worker (interview-story-bank 2.4)", () => {
  it("suggests on demand, keeps them on shortlist, and counts in the drafts cap", async () => {
    const s = setup([reply, reply]);
    const res = await request(s.app).post(`/offers/${s.offerId}/stories`).expect(201);
    expect(res.body.suggestions).toEqual(reply.suggestions);
    // The shortlist trigger keeps existing suggestions: no second call.
    await request(s.app).post(`/offers/${s.offerId}/stories?when=shortlist`).expect(200);
    expect(s.client.requests).toHaveLength(1);
    // "Suggest again" asks, and the cap of one draft a day is used up.
    await request(s.app).post(`/offers/${s.offerId}/stories`).expect(429);
    expect(storySuggestionsFor(s.ctx.db, s.offerId, "x")?.row.items).toHaveLength(1);
  });

  it("an empty story bank makes no call", async () => {
    const s = setup([reply], false);
    const res = await request(s.app).post(`/offers/${s.offerId}/stories`).expect(200);
    expect(res.body.suggestions).toBeNull();
    expect(s.client.requests).toHaveLength(0);
  });
});

describe("interview stage trigger (interview-story-bank D3)", () => {
  it("asks for stories when an application reaches an interview stage", async () => {
    const s = setup([]);
    const asked: number[] = [];
    const prep = new PrepService({
      db: s.ctx.db,
      profile: s.ctx.profile,
      client: new FakeLlmClient([]),
      budget: new LlmBudget(llmUsageStore(s.ctx.db), () => ({ scoring: 0, drafts: 0 })),
      suggestStories: async (offerId) => void asked.push(offerId),
    });
    const app = createApplication(s.ctx.db, { offerId: s.offerId });
    await prep.autoPrepare(app.id);
    expect(asked).toEqual([]);
    moveStage(s.ctx.db, app.id, "technical_interview");
    await prep.autoPrepare(app.id);
    expect(asked).toEqual([s.offerId]);
  });
});
