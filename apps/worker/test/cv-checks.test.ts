// cv-checks 2.2: the worker endpoint, within the drafts cap, on the fictional example profile.
import { cpSync } from "node:fs";
import { join } from "node:path";
import { FakeLlmClient, FALLBACK_QUESTION, LlmBudget, saveVariant } from "@job-radar/core";
import { getCvCheck, llmUsageStore } from "@job-radar/db";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { DraftService } from "../src/drafts/service";
import { tempProfileDir, testContext } from "./helpers";

const seedDir = join(import.meta.dirname, "..", "..", "..", "profile-seed");

const VARIANT_TEXT = `## Experience
### Contoso Payments — Frontend Lead · 2018 – 2022
- Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system.
- Introduced end-to-end tests and CI that took releases from monthly to daily.
`;

function setup(responses: unknown[], opts: { withBank?: boolean; draftsCap?: number } = {}) {
  const dir = tempProfileDir();
  if (opts.withBank ?? true) cpSync(join(seedDir, "interview.yaml"), join(dir, "interview.yaml"));
  saveVariant(dir, { name: "Frontend Lead", useFor: "Frontend lead roles", text: VARIANT_TEXT });
  const ctx = testContext(dir);
  const client = new FakeLlmClient(responses);
  const budget = new LlmBudget(llmUsageStore(ctx.db), () => ({
    scoring: 100,
    drafts: opts.draftsCap ?? 5,
  }));
  const drafts = new DraftService({ db: ctx.db, profile: ctx.profile, client, budget });
  return { ctx, client, app: createApp({ ...ctx, drafts }) };
}

describe("CV checks in the worker (cv-checks 2.2)", () => {
  it("checks a variant: questions, a verified contradiction, stored with the date", async () => {
    const s = setup([
      {
        questions: [
          { bullet: 0, question: "How many merchants used the dashboard each month?" },
          { bullet: 1, question: "Cut release time by 90%?" },
        ],
        contradictions: [
          {
            field: "title",
            cv_quote: "Frontend Lead",
            other_quote: "Full-Stack Engineer",
            source: "master",
            note: "The master CV gives another title for Contoso Payments.",
          },
        ],
      },
    ]);
    const res = await request(s.app).post("/profile/cv-check/frontend-lead").expect(201);
    expect(res.body.result.bullets).toEqual([
      {
        text: "Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system.",
        question: "How many merchants used the dashboard each month?",
      },
      {
        text: "Introduced end-to-end tests and CI that took releases from monthly to daily.",
        question: FALLBACK_QUESTION,
      },
    ]);
    expect(res.body.result.contradictions).toMatchObject([
      { field: "title", source: "Master CV", quote: "Frontend Lead" },
    ]);
    expect(s.client.requests[0]).toMatchObject({ kind: "drafting", model: "sonnet" });
    const row = getCvCheck(s.ctx.db, "frontend-lead")!;
    expect(row.inputHash).toMatch(/^[0-9a-f]{16}$/);
    expect(row.checkedAt).toBeInstanceOf(Date);
  });

  it("checks the master CV against the stories only", async () => {
    const s = setup([{ questions: [], contradictions: [] }]);
    await request(s.app).post("/profile/cv-check/master").expect(201);
    expect(s.client.requests[0]!.prompt).toContain("monolith-migration");
    expect(s.client.requests[0]!.prompt).not.toContain('Master CV (source "master")');
  });

  it("without a story bank, compares the variant with the master CV and says so", async () => {
    const s = setup([{ questions: [], contradictions: [] }], { withBank: false });
    const res = await request(s.app).post("/profile/cv-check/frontend-lead").expect(201);
    expect(res.body.result.storyBankEmpty).toBe(true);
    expect(s.client.requests[0]!.prompt).not.toContain("Interview stories");
  });

  it("when the drafts cap is used up, keeps and returns the list without questions", async () => {
    const s = setup([], { draftsCap: 0 });
    const res = await request(s.app).post("/profile/cv-check/frontend-lead").expect(201);
    expect(res.body.result.skipped).toBe("budget");
    expect(res.body.result.bullets.map((b: { question: unknown }) => b.question)).toEqual([
      null,
      null,
    ]);
    expect(s.client.requests).toHaveLength(0);
    expect(getCvCheck(s.ctx.db, "frontend-lead")?.result.skipped).toBe("budget");
  });

  it("refuses an unknown CV and a malformed id", async () => {
    const s = setup([]);
    await request(s.app).post("/profile/cv-check/no-such-cv").expect(404);
    await request(s.app).post("/profile/cv-check/Bad_Id").expect(400);
  });
});
