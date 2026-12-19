import { FakeLlmClient, LlmBudget, MemoryUsageStore } from "@job-radar/core";
import {
  getApplicationForOffer,
  getOffer,
  listOffers,
  setScoreStatus,
  setTriage,
  upsertSource,
} from "@job-radar/db";
import { createPoliteFetcher } from "@job-radar/sources";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { importOffer } from "../src/ingest/import";
import { ingestOffers } from "../src/ingest/pipeline";
import type { ScoringService } from "../src/scoring/service";
import { testContext } from "./helpers";

const NOW = new Date("2026-11-16T12:00:00Z");
const page = readFileSync(
  join(import.meta.dirname, "../../../packages/sources/test/fixtures/import/linkedin-guest.html"),
  "utf8",
);
const URL_ = "https://www.linkedin.com/jobs/view/4364680526/";

function fetcher(urls: string[] = []) {
  return createPoliteFetcher({
    minIntervalMs: 0,
    sleep: async () => {},
    fetchImpl: (async (input: string | URL | Request) => {
      urls.push(String(input));
      return String(input).includes("jobs-guest")
        ? new Response(page)
        : new Response("nope", { status: 404 });
    }) as typeof fetch,
  });
}

/** Scoring running (or paused) without a model: records what the import queues. */
function scoringStub(paused = false) {
  return { isPaused: () => paused, enqueue: vi.fn((ids: number[]) => ids.length) };
}

function ctx(scoring: ReturnType<typeof scoringStub> | null = scoringStub()) {
  const c = testContext();
  return {
    ...c,
    scoring: (scoring ?? undefined) as unknown as ScoringService | undefined,
    llm: {
      client: new FakeLlmClient(),
      budget: new LlmBudget(new MemoryUsageStore(), () => ({ scoring: 10, drafts: 10 })),
    },
  };
}

describe("import an offer from a link", () => {
  it("stores it without the pre-filter and records the application", async () => {
    const c = ctx();
    const appliedAt = new Date("2026-11-14T11:00:00Z");
    const r = await importOffer(c, { url: URL_, appliedAt }, { fetcher: fetcher(), now: NOW });
    expect(r).toMatchObject({ existed: false, method: "linkedin", queued: true, waiting: false });
    const offer = getOffer(c.db, r.offerId)!;
    // Helsinki on-site-ish and outside the keywords: still kept, because the owner chose it.
    expect(offer).toMatchObject({
      sourceId: "manual",
      triage: "new",
      scoreStatus: "awaiting_score",
      companyName: "Futurice",
    });
    expect(getApplicationForOffer(c.db, r.offerId)?.appliedAt.toISOString()).toBe(
      appliedAt.toISOString(),
    );
  });

  it("finds an offer it already has, from another source, and does not duplicate it", async () => {
    const c = ctx();
    upsertSource(c.db, { id: "email_alerts", type: "email_alerts", name: "Email" });
    const counts = ingestOffers(
      c.db,
      "email_alerts",
      [
        {
          sourceId: "email_alerts",
          externalId: "linkedin:4364680526",
          sourceUrl: URL_,
          title: "Senior AI Engineer",
          companyName: "Futurice",
          description: "From an alert",
        },
      ],
      c.profile.get()!.preferences,
      NOW,
    );
    const first = await importOffer(c, { url: URL_ }, { fetcher: fetcher(), now: NOW });
    expect(first.existed).toBe(true);
    const again = await importOffer(c, { url: URL_ }, { fetcher: fetcher(), now: NOW });
    expect(again.offerId).toBe(first.offerId);
    expect(listOffers(c.db).total).toBe(1);
    if (counts.newOfferIds[0]) expect(first.offerId).toBe(counts.newOfferIds[0]);
  });

  // A-0072: the message says "scoring it now" only when the offer was queued.
  it("does not queue an offer it already scored, and queues a known one never scored", async () => {
    const c = ctx();
    upsertSource(c.db, { id: "email_alerts", type: "email_alerts", name: "Email" });
    const alert = {
      sourceId: "email_alerts",
      externalId: "linkedin:4364680526",
      sourceUrl: URL_,
      title: "Senior AI Engineer",
      companyName: "Fictional Oy",
      description: "From an alert",
    };
    const id = ingestOffers(c.db, "email_alerts", [alert], c.profile.get()!.preferences, NOW)
      .newOfferIds[0]!;
    setScoreStatus(c.db, id, "scored");
    const scored = await importOffer(c, { url: URL_ }, { fetcher: fetcher(), now: NOW });
    expect(scored).toMatchObject({ offerId: id, existed: true, queued: false, waiting: false });
    expect(getOffer(c.db, id)!.scoreStatus).toBe("scored");

    // Filtered before any score: brought back and queued.
    setTriage(c.db, id, "filtered", "keywords");
    setScoreStatus(c.db, id, "not_scored");
    const filtered = await importOffer(c, { url: URL_ }, { fetcher: fetcher(), now: NOW });
    expect(filtered).toMatchObject({ offerId: id, existed: true, queued: true });
    expect(getOffer(c.db, id)!).toMatchObject({ triage: "new", scoreStatus: "awaiting_score" });
  });

  it("says the offer waits, not that it is being scored, while scoring is paused", async () => {
    const stub = scoringStub(true);
    const r = await importOffer(ctx(stub), { url: URL_ }, { fetcher: fetcher(), now: NOW });
    expect(r).toMatchObject({ existed: false, queued: false, waiting: true });
    expect(stub.enqueue).not.toHaveBeenCalled();
    const off = await importOffer(ctx(null), { url: URL_ }, { fetcher: fetcher(), now: NOW });
    expect(off).toMatchObject({ queued: false, waiting: true });
  });

  it("only requests LinkedIn's public page", async () => {
    const urls: string[] = [];
    await importOffer(ctx(), { url: URL_ }, { fetcher: fetcher(urls), now: NOW });
    expect(urls).toEqual(["https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/4364680526"]);
  });
});
