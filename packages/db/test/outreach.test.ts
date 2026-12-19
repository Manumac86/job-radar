import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "../src/client";
import { migrationsDir } from "../src/paths";
import {
  addContact,
  createOutreachDraft,
  createPerson,
  kindCounts,
  latestOutreachDrafts,
  listContacts,
  markContactReminded,
  mergeCompanies,
  mergePeople,
  outreachFollowUpsDue,
  setPersonKind,
  shiftDay,
  upsertCompany,
} from "../src/index";
import { memoryDb, seedOfferSql } from "./helpers";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const person = (db: ReturnType<typeof memoryDb>, name: string, company = "Contoso") =>
  createPerson(db, {
    name,
    role: null,
    company,
    linkedinUrl: null,
    email: null,
    phone: null,
    other: null,
    note: null,
  });

describe("migration 0018_company_people_outreach", () => {
  it("upgrades a 0017 database: people keep their rows with no kind", () => {
    const dir = mkdtempSync(join(tmpdir(), "job-radar-db-"));
    dirs.push(dir);
    const old = join(dir, "migrations");
    cpSync(migrationsDir(), old, { recursive: true });
    const journalFile = join(old, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8")) as { entries: { tag: string }[] };
    const cut = journal.entries.findIndex((e) => e.tag.startsWith("0018_"));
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
    first.$client
      .prepare("insert into people (name, role) values ('Fictional Person', 'CTO')")
      .run();
    closeDatabase(first);
    const db = openDatabase({ path });
    expect(db.$client.prepare("select name, kind from people").get()).toEqual({
      name: "Fictional Person",
      kind: null,
    });
    expect(db.$client.prepare("select count(*) n from contact_log").get()).toEqual({ n: 0 });
    closeDatabase(db);
  });
});

describe("people per company (company-people-outreach D1)", () => {
  it("counts decision makers, recruiters and peers per company", () => {
    const db = memoryDb();
    const a = person(db, "Jane Roe");
    const b = person(db, "John Doe");
    const c = person(db, "Ana Diaz");
    person(db, "Unset Kind");
    setPersonKind(db, a.id, "recruiter");
    setPersonKind(db, b.id, "recruiter");
    setPersonKind(db, c.id, "peer");
    const contoso = a.companyId ?? 0;
    expect(kindCounts(db).get(contoso)).toEqual({ decision_maker: 0, recruiter: 2, peer: 1 });
  });
});

describe("contact log and follow-ups (company-people-outreach D3, D4)", () => {
  it("shows an entry on the person, the company and the offer", () => {
    const db = memoryDb();
    const jane = person(db, "Jane Roe");
    addContact(db, {
      personId: jane.id,
      occurredOn: "2026-12-17",
      channel: "linkedin",
      kind: "first_message",
    });
    expect(listContacts(db, { personId: jane.id }).map((c) => c.personName)).toEqual(["Jane Roe"]);
    expect(listContacts(db, { companyId: jane.companyId ?? 0 })).toHaveLength(1);
    expect(() =>
      addContact(db, { personId: jane.id, occurredOn: "17/12", channel: "email", kind: "reply" }),
    ).toThrow(/date/);
  });

  it("a message with no reply after N days is due once; a reply or a later follow-up stops it", () => {
    const db = memoryDb();
    const jane = person(db, "Jane Roe");
    const john = person(db, "John Doe");
    const first = addContact(db, {
      personId: jane.id,
      occurredOn: "2026-12-10",
      channel: "linkedin",
      kind: "first_message",
    });
    addContact(db, {
      personId: john.id,
      occurredOn: "2026-12-10",
      channel: "email",
      kind: "first_message",
    });
    addContact(db, {
      personId: john.id,
      occurredOn: "2026-12-13",
      channel: "email",
      kind: "reply",
    });
    expect(outreachFollowUpsDue(db, 5, "2026-12-14").map((c) => c.id)).toEqual([]);
    expect(outreachFollowUpsDue(db, 5, "2026-12-15").map((c) => c.personName)).toEqual([
      "Jane Roe",
    ]);
    markContactReminded(db, first.id);
    expect(outreachFollowUpsDue(db, 5, "2026-12-20")).toEqual([]);
    // A new follow-up starts its own wait.
    addContact(db, {
      personId: jane.id,
      occurredOn: "2026-12-16",
      channel: "linkedin",
      kind: "follow_up",
    });
    expect(outreachFollowUpsDue(db, 5, "2026-12-21").map((c) => c.kind)).toEqual(["follow_up"]);
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("merging people or companies keeps the log", () => {
    const db = memoryDb();
    const a = person(db, "Jane Roe");
    const b = person(db, "Jane R.", "Contoso Labs");
    addContact(db, {
      personId: b.id,
      occurredOn: "2026-12-17",
      channel: "event",
      kind: "first_message",
    });
    mergePeople(db, a.id, b.id);
    expect(listContacts(db, { personId: a.id })).toHaveLength(1);
    const labs = upsertCompany(db, { name: "Contoso Labs", normalizedName: "contoso labs" });
    createOutreachDraft(db, {
      companyId: labs.id,
      offerId: null,
      audience: "peer",
      connectionNote: "Hi [NAME]",
      message: "Hello [NAME]",
      verify: [],
      shortened: false,
      instruction: null,
      model: null,
    });
    mergeCompanies(db, a.companyId ?? 0, labs.id);
    expect(latestOutreachDrafts(db, a.companyId ?? 0)).toHaveLength(1);
  });
});

describe("outreach drafts (company-people-outreach D5)", () => {
  it("keeps versions per company, offer and audience; the latest per audience is listed", () => {
    const db = memoryDb();
    const c = upsertCompany(db, { name: "Contoso", normalizedName: "contoso" });
    const base = {
      companyId: c.id,
      offerId: null,
      connectionNote: "Hi [NAME]",
      message: "Hello [NAME]",
      verify: [],
      shortened: false,
      instruction: null,
      model: "fake",
    };
    createOutreachDraft(db, { ...base, audience: "decision_maker" });
    const v2 = createOutreachDraft(db, {
      ...base,
      audience: "decision_maker",
      instruction: "shorter",
    });
    createOutreachDraft(db, { ...base, audience: "recruiter" });
    expect(v2.version).toBe(2);
    expect(latestOutreachDrafts(db, c.id).map((d) => [d.audience, d.version])).toEqual([
      ["decision_maker", 2],
      ["recruiter", 1],
    ]);
  });
});

describe("the company's contact log (review of A-0060)", () => {
  it("includes the entries of people who work there now", () => {
    const db = memoryDb();
    const solo = createPerson(db, {
      name: "Rae Moss",
      role: null,
      company: null,
      linkedinUrl: null,
      email: null,
      phone: null,
      other: null,
      note: null,
    });
    addContact(db, {
      personId: solo.id,
      occurredOn: "2026-12-17",
      channel: "email",
      kind: "first_message",
    });
    const contoso = upsertCompany(db, { name: "Contoso", normalizedName: "contoso" });
    db.$client.prepare("update people set company_id = ? where id = ?").run(contoso.id, solo.id);
    expect(listContacts(db, { companyId: contoso.id }).map((c) => c.personName)).toEqual([
      "Rae Moss",
    ]);
  });
});
