import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "../src/client";
import { migrationsDir } from "../src/paths";
import {
  addNote,
  addOfferLink,
  addPersonToOffer,
  companyOffers,
  createDraft,
  findRecentDuplicate,
  getCompany,
  listDrafts,
  offerTimeline,
  offersAwaitingScore,
  openOfferIds,
  peopleForOffer,
  conversationsForApplication,
  createApplication,
  createConversation,
  deleteConversation,
  getApplication,
  insertOffer,
  listOffers,
  markNotRepost,
  mergeRepost,
  openApplicationsAtSameCompany,
  replyMetrics,
  repostCandidates,
  RepostMergeError,
  upsertCompany,
} from "../src/index";
import { memoryDb, seedOfferSql, seedSource } from "./helpers";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const day = 86_400_000;
const base = new Date("2026-11-01T10:00:00Z");

function offer(db: ReturnType<typeof memoryDb>, company: string, title: string, daysLater = 0) {
  const c = upsertCompany(db, { name: company, normalizedName: company.toLowerCase() });
  const o = insertOffer(db, {
    sourceId: "greenhouse",
    externalId: `${title}-${Math.random()}`,
    sourceUrl: "https://jobs.example.invalid/1",
    title,
    normalizedTitle: title.toLowerCase(),
    companyId: c.id,
    companyName: company,
    market: "home",
  });
  db.$client
    .prepare("update offers set first_seen_at = ? where id = ?")
    .run(base.getTime() + daysLater * day, o.id);
  return o;
}

describe("migration 0021_conversations_and_reposts", () => {
  it("upgrades a 0020 database: offers are not merged", () => {
    const dir = mkdtempSync(join(tmpdir(), "job-radar-db-"));
    dirs.push(dir);
    const old = join(dir, "migrations");
    cpSync(migrationsDir(), old, { recursive: true });
    const journalFile = join(old, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8")) as { entries: { tag: string }[] };
    const cut = journal.entries.findIndex((e) => e.tag.startsWith("0021_"));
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
    expect(db.$client.prepare("select merged_into from offers").get()).toEqual({
      merged_into: null,
    });
    closeDatabase(db);
  });
});

describe("conversations (conversations-and-reposts D1, D2)", () => {
  it("one call linked to four applications counts once, and four in the funnel; stages stay", () => {
    const db = memoryDb();
    seedSource(db);
    const apps = ["Frontend", "Backend", "Platform", "Data"].map((t) =>
      createApplication(db, { offerId: offer(db, "Repostline", `${t} Engineer`).id, at: base }),
    );
    expect(openApplicationsAtSameCompany(db, apps[0]!.id).map((a) => a.title)).toEqual([
      "Backend Engineer",
      "Platform Engineer",
      "Data Engineer",
    ]);
    const c = createConversation(db, {
      occurredOn: "2026-11-05",
      kind: "recruiter_call",
      applicationIds: apps.map((a) => a.id),
    });
    for (const a of apps) {
      expect(conversationsForApplication(db, a.id).map((x) => x.applications.length)).toEqual([4]);
      expect(getApplication(db, a.id)?.stage).toBe("applied");
    }
    const m = replyMetrics(db, { since: new Date("2026-10-01"), until: new Date("2026-12-01") });
    expect(m.conversations).toBe(1);
    expect(Object.values(m.conversedByMarket)).toEqual([4]);
    deleteConversation(db, c.id);
    expect(conversationsForApplication(db, apps[1]!.id)).toEqual([]);
    expect(() =>
      createConversation(db, { occurredOn: "2026-11-05", kind: "other", applicationIds: [] }),
    ).toThrow(/at least one application/);
  });
});

describe("reposts (conversations-and-reposts D3, D4)", () => {
  it("suggests a similar title 20 days apart, not a different role or one 40 days apart", () => {
    const db = memoryDb();
    seedSource(db);
    const a = offer(db, "Repostline", "Senior Frontend Engineer (React)");
    const b = offer(db, "Repostline", "Senior Frontend Engineer", 20);
    offer(db, "Repostline", "Data Engineer", 5);
    offer(db, "Repostline", "Senior Frontend Engineer", 45);
    expect(repostCandidates(db, a.id).map((o) => o.id)).toEqual([b.id]);
    expect(repostCandidates(db, b.id).map((o) => o.id)).toContain(a.id);
    markNotRepost(db, b.id, a.id);
    expect(repostCandidates(db, a.id)).toEqual([]);
  });

  it("merging keeps the earlier offer with both links and hides the later one", () => {
    const db = memoryDb();
    seedSource(db);
    const a = offer(db, "Repostline", "Senior Frontend Engineer (React)");
    const b = offer(db, "Repostline", "Senior Frontend Engineer", 20);
    addOfferLink(db, a.id, {
      sourceId: "greenhouse",
      externalId: "li-1",
      url: "https://a.example",
    });
    addOfferLink(db, b.id, {
      sourceId: "greenhouse",
      externalId: "li-2",
      url: "https://b.example",
    });
    const app = createApplication(db, { offerId: b.id, at: base });
    const links = () =>
      (
        db.$client
          .prepare("select count(*) n from offer_links where offer_id in (?, ?)")
          .get(a.id, b.id) as { n: number }
      ).n;
    const before = links();
    expect(mergeRepost(db, b.id, a.id)).toEqual({ kept: a.id, merged: b.id });
    expect(listOffers(db, { limit: 50 }).rows.map((o) => o.id)).toEqual([a.id]);
    expect(
      db.$client.prepare("select count(*) n from offer_links where offer_id = ?").get(a.id),
    ).toEqual({ n: before });
    expect(getApplication(db, app.id)?.offerId).toBe(a.id);
  });

  it("refuses to merge when both offers have an application", () => {
    const db = memoryDb();
    seedSource(db);
    const a = offer(db, "Repostline", "Senior Frontend Engineer (React)");
    const b = offer(db, "Repostline", "Senior Frontend Engineer", 20);
    createApplication(db, { offerId: a.id, at: base });
    createApplication(db, { offerId: b.id, at: base });
    expect(() => mergeRepost(db, a.id, b.id)).toThrow(RepostMergeError);
  });
});

describe("merged reposts stay out of everything (review of A-0051)", () => {
  it("moves notes, people, drafts and stories; is never scored, counted or matched again", () => {
    const db = memoryDb();
    seedSource(db);
    const a = offer(db, "Repostline", "Senior Frontend Engineer (React)");
    const b = offer(db, "Repostline", "Senior Frontend Engineer", 20);
    addNote(db, b.id, "Fictional note on the repost.");
    const person = addPersonToOffer(db, b.id, {
      name: "Rae Moss",
      role: "Recruiter",
      linkedinUrl: null,
      email: null,
      phone: null,
      other: null,
      note: null,
    });
    createDraft(db, { offerId: a.id, message: "Kept draft", model: "fake" });
    createDraft(db, { offerId: b.id, message: "Merged draft", model: "fake" });
    createApplication(db, { offerId: b.id, at: base });
    mergeRepost(db, a.id, b.id);
    expect(offerTimeline(db, a.id).map((e) => e.message)).toContain(
      "Fictional note on the repost.",
    );
    expect(peopleForOffer(db, a.id).map((p) => p.id)).toContain(person.id);
    expect(listDrafts(db, a.id).map((d) => [d.message, d.version])).toEqual(
      expect.arrayContaining([
        ["Kept draft", 1],
        ["Merged draft", 2],
      ]),
    );
    expect(offersAwaitingScore(db).map((o) => o.id)).not.toContain(b.id);
    expect(openOfferIds(db)).not.toContain(b.id);
    const company = getCompany(db, a.companyId ?? 0);
    expect(companyOffers(db, company?.id ?? 0).map((o) => o.id)).toEqual([a.id]);
    // A later sighting with B's exact title lands on the kept offer.
    expect(
      findRecentDuplicate(db, a.companyId ?? 0, "senior frontend engineer", new Date(0))?.id,
    ).toBe(a.id);
    // A stale page cannot merge them again the other way round.
    expect(() => mergeRepost(db, b.id, a.id)).toThrow(/already merged/);
  });
});
