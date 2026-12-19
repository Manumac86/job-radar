import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "../src/client";
import { migrationsDir } from "../src/paths";
import { latestScoresFromVersion, recordScore } from "../src/index";
import { memoryDb, seedOffer, seedOfferSql, seedSource } from "./helpers";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const score = (offerId: number, extra: Record<string, unknown> = {}) => ({
  offerId,
  overall: 73,
  modelOverall: 85,
  skillsFit: 80,
  seniorityFit: 80,
  rateFit: 80,
  locationFit: 80,
  engagementFit: 80,
  scoreClass: "possible" as const,
  rationale: "Fictional.",
  model: "haiku",
  ...extra,
});

describe("migration 0012_recruiter_lens", () => {
  it("upgrades a 0011 database: old scores have no recruiter-lens fields", () => {
    const dir = mkdtempSync(join(tmpdir(), "job-radar-db-"));
    dirs.push(dir);
    const old = join(dir, "migrations");
    cpSync(migrationsDir(), old, { recursive: true });
    const journalFile = join(old, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8")) as { entries: { tag: string }[] };
    const cut = journal.entries.findIndex((e) => e.tag.startsWith("0012_"));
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
    const { id } = seedOfferSql(first);
    first.$client
      .prepare(
        "insert into scores (offer_id, overall, model_overall, skills_fit, seniority_fit, rate_fit, location_fit, engagement_fit, score_class, rationale, model, created_at, scoring_version) values (?, 70, 70, 70, 70, 50, 70, 70, 'possible', 'ok', 'haiku', ?, 2)",
      )
      .run(id, Date.now());
    closeDatabase(first);
    const db = openDatabase({ path });
    expect(
      db.$client
        .prepare(
          "select transferable_fit, domain_fit, critical_requirements, critical_coverage, weights from scores where offer_id = ?",
        )
        .get(id),
    ).toEqual({
      transferable_fit: null,
      domain_fit: null,
      critical_requirements: null,
      critical_coverage: null,
      weights: null,
    });
    closeDatabase(db);
  });
});

describe("recruiter-lens fields on scores", () => {
  it("stores them, and lists latest scores from a version", () => {
    const db = memoryDb();
    seedSource(db);
    const a = seedOffer(db);
    const b = seedOffer(db);
    recordScore(db, score(a.id, { scoringVersion: 2, createdAt: new Date(1) }));
    const s = recordScore(
      db,
      score(a.id, {
        scoringVersion: 3,
        transferableFit: 70,
        domainFit: 60,
        criticalRequirements: [{ requirement: "Go", status: "missing", evidence: null }],
        criticalCoverage: 0,
        weights: { critical: 25 },
        createdAt: new Date(2),
      }),
    );
    expect(s).toMatchObject({ transferableFit: 70, domainFit: 60, criticalCoverage: 0 });
    expect(s.criticalRequirements).toEqual([
      { requirement: "Go", status: "missing", evidence: null },
    ]);
    recordScore(db, score(b.id, { scoringVersion: 2 }));
    expect(latestScoresFromVersion(db, 3).map((r) => r.id)).toEqual([s.id]);
  });
});
