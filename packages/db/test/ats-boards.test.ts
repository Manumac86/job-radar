import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "../src/client";
import { migrationsDir } from "../src/paths";
import {
  addTargetCompany,
  boardsToPoll,
  getCompany,
  importCompanyFile,
  recordBoardRead,
  updateCompany,
  upsertCompany,
} from "../src/index";
import { memoryDb, seedOfferSql } from "./helpers";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("migration 0017_ats_target_companies", () => {
  it("upgrades a 0016 database: companies poll by default and have no board read yet", () => {
    const dir = mkdtempSync(join(tmpdir(), "job-radar-db-"));
    dirs.push(dir);
    const old = join(dir, "migrations");
    cpSync(migrationsDir(), old, { recursive: true });
    const journalFile = join(old, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8")) as { entries: { tag: string }[] };
    const cut = journal.entries.findIndex((e) => e.tag.startsWith("0017_"));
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
    seedOfferSql(first);
    closeDatabase(first);
    const db = openDatabase({ path });
    expect(
      db.$client
        .prepare("select poll_board, board_read_at, board_open_roles, board_error from companies")
        .get(),
    ).toEqual({ poll_board: 1, board_read_at: null, board_open_roles: null, board_error: null });
    closeDatabase(db);
  });
});

describe("ATS boards from the company list (ats-target-companies D1, D5)", () => {
  it("lists companies with a supported ATS, a slug and polling on, targets or not", () => {
    const db = memoryDb();
    const a = addTargetCompany(db, { name: "Contoso", normalizedName: "contoso" }).company;
    updateCompany(db, a.id, { ats: "greenhouse", atsSlug: " contoso " });
    const b = upsertCompany(db, { name: "Fabrikam", normalizedName: "fabrikam" });
    updateCompany(db, b.id, { ats: "workable", atsSlug: "fabrikam" });
    const off = upsertCompany(db, { name: "Adatum", normalizedName: "adatum" });
    updateCompany(db, off.id, { ats: "lever", atsSlug: "adatum" });
    db.$client.prepare("update companies set poll_board = 0 where id = ?").run(off.id);
    const noSlug = upsertCompany(db, { name: "Litware", normalizedName: "litware" });
    updateCompany(db, noSlug.id, { ats: "ashby" });
    const other = upsertCompany(db, { name: "Northwind", normalizedName: "northwind" });
    updateCompany(db, other.id, { ats: "other", atsSlug: "northwind" });

    expect(boardsToPoll(db).map((c) => [c.name, c.ats, c.slug])).toEqual([
      ["Contoso", "greenhouse", "contoso"],
      ["Fabrikam", "workable", "fabrikam"],
    ]);
    expect(boardsToPoll(db, "workable").map((c) => c.name)).toEqual(["Fabrikam"]);
  });

  it("records the latest board read: open roles or the error", () => {
    const db = memoryDb();
    const c = upsertCompany(db, { name: "Contoso", normalizedName: "contoso" });
    const at = new Date("2026-12-17T08:00:00Z");
    recordBoardRead(db, c.id, { openRoles: 4, error: null, at });
    expect(getCompany(db, c.id)).toMatchObject({
      boardOpenRoles: 4,
      boardError: null,
      boardReadAt: at,
    });
    recordBoardRead(db, c.id, { openRoles: null, error: "HTTP 404" });
    expect(getCompany(db, c.id)).toMatchObject({ boardOpenRoles: null, boardError: "HTTP 404" });
  });
});

describe("importing the companies file (ats-target-companies D2)", () => {
  it("creates new companies, fills a known one, keeps a disabled entry off, and is idempotent", () => {
    const db = memoryDb();
    const known = upsertCompany(db, {
      name: "Contoso",
      normalizedName: "contoso",
      website: "https://contoso.example",
    });
    const entries = [
      {
        name: "Contoso",
        normalizedName: "contoso",
        ats: "greenhouse",
        slug: "contoso",
        enabled: true,
      },
      {
        name: "Fabrikam",
        normalizedName: "fabrikam",
        ats: "lever",
        slug: "fabrikam",
        enabled: false,
        notes: "paused",
      },
    ] as const;
    expect(importCompanyFile(db, entries)).toEqual({ created: 1, updated: 1 });
    expect(getCompany(db, known.id)).toMatchObject({
      ats: "greenhouse",
      atsSlug: "contoso",
      pollBoard: true,
      website: "https://contoso.example",
      targetStatus: null,
    });
    expect(boardsToPoll(db).map((c) => c.name)).toEqual(["Contoso"]);
    // A second import changes nothing new: no duplicates.
    expect(importCompanyFile(db, entries)).toEqual({ created: 0, updated: 2 });
    expect(db.$client.prepare("select count(*) n from companies").get()).toEqual({ n: 2 });
  });
});
