import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ELIGIBILITY_STATUSES, MARKETS } from "@job-radar/core";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "../src/client";
import { migrationsDir } from "../src/paths";
import {
  ELIGIBILITY_VALUES,
  MARKET_VALUES,
  getOffer,
  recordScore,
  scoreHistory,
} from "../src/index";
import { memoryDb, seedOffer, seedSource } from "./helpers";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const NOW = new Date("2026-12-01T10:00:00Z");

const score = (offerId: number, extra: Record<string, unknown> = {}) => ({
  offerId,
  overall: 58,
  modelOverall: 78,
  skillsFit: 80,
  seniorityFit: 80,
  rateFit: 50,
  locationFit: 40,
  engagementFit: 80,
  scoreClass: "weak" as const,
  rationale: "Good fit, but located in the US.",
  model: "haiku",
  createdAt: NOW,
  ...extra,
});

describe("migration 0011_work_eligibility", () => {
  it("upgrades a 0010 database: old scores are version 1 with no eligibility", () => {
    const dir = mkdtempSync(join(tmpdir(), "job-radar-db-"));
    dirs.push(dir);
    const old = join(dir, "migrations");
    cpSync(migrationsDir(), old, { recursive: true });
    const journalFile = join(old, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8")) as {
      entries: { tag: string }[];
    };
    const cut = journal.entries.findIndex((e) => e.tag.startsWith("0011_"));
    writeFileSync(
      journalFile,
      JSON.stringify({ ...journal, entries: journal.entries.slice(0, cut) }),
    );
    const path = join(dir, "radar.sqlite");
    const first = openDatabase({ path, migrate: false });
    migrate(first, { migrationsFolder: old });
    first.$client
      .prepare(
        "insert into sources (id, type, name, enabled) values ('greenhouse', 'greenhouse', 'g', 1)",
      )
      .run();
    const offerId = Number(
      first.$client
        .prepare(
          "insert into offers (source_id, external_id, source_url, title, normalized_title, company_name, score, score_class) values ('greenhouse', '1', 'https://x.invalid', 'AI Engineer', 'ai engineer', 'Acme', 70, 'possible')",
        )
        .run().lastInsertRowid,
    );
    first.$client
      .prepare(
        "insert into scores (offer_id, overall, model_overall, skills_fit, seniority_fit, rate_fit, location_fit, engagement_fit, score_class, rationale, model, created_at) values (?, 70, 70, 70, 70, 50, 70, 70, 'possible', 'ok', 'haiku', ?)",
      )
      .run(offerId, NOW.getTime());
    closeDatabase(first);

    const db = openDatabase({ path });
    expect(
      db.$client
        .prepare(
          "select scoring_version, eligibility, market, cap_reason, eligibility_penalty from scores where offer_id = ?",
        )
        .get(offerId),
    ).toEqual({
      scoring_version: 1,
      eligibility: null,
      market: null,
      cap_reason: null,
      eligibility_penalty: 0,
    });
    expect(
      db.$client.prepare("select eligibility, market, score from offers where id = ?").get(offerId),
    ).toEqual({ eligibility: null, market: null, score: 70 });
    closeDatabase(db);
  });
});

describe("recordScore with eligibility", () => {
  it("stores the new fields and copies eligibility and market to the offer", () => {
    const db = memoryDb();
    seedSource(db);
    const offer = seedOffer(db);
    recordScore(db, score(offer.id, { scoringVersion: 1, createdAt: new Date(NOW.getTime() - 1) }));
    const s = recordScore(
      db,
      score(offer.id, {
        scoringVersion: 2,
        eligibility: "likely_not_eligible",
        eligibilityEvidence: ["Based in San Francisco."],
        eligibilitySignals: { job_countries: ["United States"] },
        market: "us_canada",
        capReason: null,
        eligibilityPenalty: 20,
      }),
    );
    expect(s).toMatchObject({
      scoringVersion: 2,
      eligibility: "likely_not_eligible",
      eligibilityEvidence: ["Based in San Francisco."],
      market: "us_canada",
      eligibilityPenalty: 20,
    });
    expect(getOffer(db, offer.id)).toMatchObject({
      score: 58,
      eligibility: "likely_not_eligible",
      market: "us_canada",
    });
    // The previous row keeps its own (empty) status.
    expect(scoreHistory(db, offer.id).map((r) => r.eligibility)).toEqual([
      "likely_not_eligible",
      null,
    ]);
  });

  it("uses the same values as the scoring rules", () => {
    expect([...ELIGIBILITY_VALUES]).toEqual([...ELIGIBILITY_STATUSES]);
    expect([...MARKET_VALUES]).toEqual([...MARKETS]);
  });
});
