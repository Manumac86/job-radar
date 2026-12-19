import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "../src/client";
import { migrationsDir } from "../src/paths";
import {
  addTargetCompany,
  companiesByNames,
  companyHistory,
  createApplication,
  getCompany,
  insertOffer,
  listTargetCompanies,
  mergeCompanies,
  peopleForOffer,
  addPersonToOffer,
  updateCompany,
  upsertCompany,
} from "../src/index";
import { memoryDb, seedOfferSql, seedSource } from "./helpers";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const offerAt = (db: ReturnType<typeof memoryDb>, name: string, title = "Fictional Engineer") => {
  const c = upsertCompany(db, { name, normalizedName: name.toLowerCase() });
  return insertOffer(db, {
    sourceId: "greenhouse",
    externalId: `${name}-${title}-${Math.random()}`,
    sourceUrl: "https://jobs.example.invalid/1",
    title,
    normalizedTitle: title.toLowerCase(),
    companyId: c.id,
    companyName: name,
  });
};

describe("migration 0016_target_companies", () => {
  it("upgrades a 0015 database: existing companies are not targets", () => {
    const dir = mkdtempSync(join(tmpdir(), "job-radar-db-"));
    dirs.push(dir);
    const old = join(dir, "migrations");
    cpSync(migrationsDir(), old, { recursive: true });
    const journalFile = join(old, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8")) as { entries: { tag: string }[] };
    const cut = journal.entries.findIndex((e) => e.tag.startsWith("0016_"));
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
      db.$client.prepare("select target_status, hiring_evidence from companies").get(),
    ).toEqual({ target_status: null, hiring_evidence: "{}" });
    closeDatabase(db);
  });
});

describe("target companies (target-companies)", () => {
  it("adds a company with no open role as researching, and an existing one without duplicating it", () => {
    const db = memoryDb();
    seedSource(db);
    offerAt(db, "Fabrikam");
    const contoso = addTargetCompany(db, {
      name: "Contoso",
      normalizedName: "contoso",
      market: "uk",
    });
    expect(contoso).toMatchObject({
      created: true,
      company: { targetStatus: "researching", market: "uk" },
    });
    const fab = addTargetCompany(db, { name: "Fabrikam", normalizedName: "fabrikam" });
    expect(fab.created).toBe(false);
    const list = listTargetCompanies(db);
    expect(list.rows.map((r) => [r.name, r.offers])).toEqual([
      ["Contoso", 0],
      ["Fabrikam", 1],
    ]);
    expect(list.byMarket).toEqual({ uk: 1, none: 1 });
  });

  it("filters by market and status, and leaving the list keeps the company and its offers", () => {
    const db = memoryDb();
    seedSource(db);
    const { company } = addTargetCompany(db, {
      name: "Contoso",
      normalizedName: "contoso",
      market: "switzerland",
    });
    addTargetCompany(db, { name: "Litware", normalizedName: "litware", market: "remote_home" });
    expect(listTargetCompanies(db, { market: "switzerland" }).rows.map((r) => r.name)).toEqual([
      "Contoso",
    ]);
    updateCompany(db, company.id, { targetStatus: null });
    expect(listTargetCompanies(db).rows.map((r) => r.name)).toEqual(["Litware"]);
    expect(getCompany(db, company.id)).toBeDefined();
  });

  it("records status and hiring-value changes in the history, unset hiring values stay null", () => {
    const db = memoryDb();
    const { company } = addTargetCompany(db, { name: "Contoso", normalizedName: "contoso" });
    expect(company).toMatchObject({
      hiringRoute: null,
      sponsorship: null,
      remoteFromHome: null,
      relocation: null,
    });
    updateCompany(db, company.id, {
      targetStatus: "contacted",
      hiringRoute: "eor",
      hiringEvidence: { hiringRoute: "https://contoso.example/faq" },
    });
    const history = companyHistory(db, company.id).map((e) => e.message);
    expect(history).toContain("Status: Researching → Contacted");
    expect(history).toContain("hiringRoute: to confirm → eor");
    expect(history.at(-1)).toBe("Became a target (Researching)");
  });

  it("an application moves a researching or contacted target to in process, never a parked one", () => {
    const db = memoryDb();
    seedSource(db);
    const a = offerAt(db, "Contoso");
    const b = offerAt(db, "Litware");
    const contoso = addTargetCompany(db, { name: "Contoso", normalizedName: "contoso" }).company;
    const litware = addTargetCompany(db, { name: "Litware", normalizedName: "litware" }).company;
    updateCompany(db, contoso.id, { targetStatus: "contacted" });
    updateCompany(db, litware.id, { targetStatus: "parked" });
    createApplication(db, { offerId: a.id });
    createApplication(db, { offerId: b.id });
    expect(getCompany(db, contoso.id)?.targetStatus).toBe("in_process");
    expect(companyHistory(db, contoso.id)[0]?.message).toBe(
      "Status: Contacted → In process (applied to an offer)",
    );
    expect(getCompany(db, litware.id)?.targetStatus).toBe("parked");
  });

  it("merges two companies: offers, people and aliases move, empty fields fill, the alias links new offers", () => {
    const db = memoryDb();
    seedSource(db);
    const o1 = offerAt(db, "Contoso Labs");
    addPersonToOffer(db, o1.id, {
      name: "Jane Roe",
      role: "CTO",
      company: "Contoso Labs",
      linkedinUrl: null,
      email: null,
      phone: null,
      other: null,
      note: null,
    });
    const keep = addTargetCompany(db, { name: "Contoso", normalizedName: "contoso" }).company;
    const merge = getCompany(db, o1.companyId!)!;
    updateCompany(db, merge.id, { hqCountry: "UK", sponsorship: "yes" });
    const kept = mergeCompanies(db, keep.id, merge.id);
    expect(kept).toMatchObject({ hqCountry: "UK", sponsorship: "yes" });
    expect(getCompany(db, merge.id)).toBeUndefined();
    expect(peopleForOffer(db, o1.id)[0]?.companyId).toBe(keep.id);
    const o2 = offerAt(db, "Contoso Labs", "Second Engineer");
    expect(o2.companyId).toBe(keep.id);
    expect(o2.companyName).toBe("Contoso Labs");
    expect(companyHistory(db, keep.id).map((e) => e.message)).toContain(
      "Merged Contoso Labs into Contoso",
    );
  });
});

describe("merging, review follow-ups (target-companies D5, D8)", () => {
  it("keeps evidence with its value and records the values the merge filled", () => {
    const db = memoryDb();
    const keep = addTargetCompany(db, { name: "Contoso", normalizedName: "contoso" }).company;
    const merge = addTargetCompany(db, {
      name: "Contoso Labs",
      normalizedName: "contoso labs",
    }).company;
    updateCompany(db, keep.id, { sponsorship: "no" });
    updateCompany(db, merge.id, {
      sponsorship: "yes",
      hiringRoute: "eor",
      hiringEvidence: {
        sponsorship: "https://x.example/visa",
        hiringRoute: "https://x.example/eor",
      },
    });
    const kept = mergeCompanies(db, keep.id, merge.id);
    // The kept "no" does not take the merged record's "yes" link; the filled route keeps its own.
    expect(kept.sponsorship).toBe("no");
    expect(kept.hiringEvidence).toEqual({ hiringRoute: "https://x.example/eor" });
    expect(companyHistory(db, keep.id).map((e) => e.message)).toContain(
      "hiringRoute: to confirm → eor (from Contoso Labs)",
    );
  });

  it("moves earlier aliases, history and research, and the preview finds aliases", () => {
    const db = memoryDb();
    const a = addTargetCompany(db, { name: "Adatum", normalizedName: "adatum" }).company;
    const b = addTargetCompany(db, { name: "Adatum Corp", normalizedName: "adatum corp" }).company;
    const c = addTargetCompany(db, { name: "Adatum Labs", normalizedName: "adatum labs" }).company;
    mergeCompanies(db, b.id, c.id); // "adatum labs" becomes an alias of b
    db.$client
      .prepare(
        "insert into company_research (company_id, reason, status) values (?, 'manual', 'done')",
      )
      .run(b.id);
    mergeCompanies(db, a.id, b.id);
    const found = companiesByNames(db, ["adatum labs", "adatum corp", "unknown"]);
    expect(found.get("adatum labs")?.id).toBe(a.id);
    expect(found.get("adatum corp")?.id).toBe(a.id);
    expect(found.has("unknown")).toBe(false);
    expect(
      db.$client.prepare("select count(*) n from company_research where company_id = ?").get(a.id),
    ).toEqual({ n: 1 });
    expect(companyHistory(db, a.id).map((e) => e.message)).toContain(
      "Merged Adatum Labs into Adatum Corp",
    );
  });

  it("a target with no market chosen is counted apart from Other", () => {
    const db = memoryDb();
    addTargetCompany(db, { name: "Contoso", normalizedName: "contoso" });
    addTargetCompany(db, { name: "Fabrikam", normalizedName: "fabrikam", market: "other" });
    expect(listTargetCompanies(db).byMarket).toEqual({ none: 1, other: 1 });
    expect(listTargetCompanies(db, { market: "none" }).rows.map((r) => r.name)).toEqual([
      "Contoso",
    ]);
  });
});
