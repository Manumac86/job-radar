import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { afterEach, describe, expect, it } from "vitest";
import { closeDatabase, openDatabase } from "../src/client";
import { migrationsDir } from "../src/paths";
import {
  countOpenMissingDetails,
  createApplication,
  missingDetails,
  moveStage,
  offerTimeline,
  responsePatterns,
  setApplicationContact,
} from "../src/index";
import { memoryDb, seedOffer, seedOfferSql, seedSource } from "./helpers";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("migration 0013_apply_with_context", () => {
  it("upgrades a 0012 database: existing applications have no contact or reason", () => {
    const dir = mkdtempSync(join(tmpdir(), "job-radar-db-"));
    dirs.push(dir);
    const old = join(dir, "migrations");
    cpSync(migrationsDir(), old, { recursive: true });
    const journalFile = join(old, "meta", "_journal.json");
    const journal = JSON.parse(readFileSync(journalFile, "utf8")) as { entries: { tag: string }[] };
    const cut = journal.entries.findIndex((e) => e.tag.startsWith("0013_"));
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
      .prepare("insert into applications (offer_id, stage) values (?, 'applied')")
      .run(id);
    closeDatabase(first);
    const db = openDatabase({ path });
    expect(
      db.$client
        .prepare("select contact_type, apply_reason from applications where offer_id = ?")
        .get(id),
    ).toEqual({ contact_type: null, apply_reason: null });
    closeDatabase(db);
  });
});

describe("contact and reason on an application (apply-with-context D3)", () => {
  it("records the contact and the reason given when marking as applied", () => {
    const db = memoryDb();
    seedSource(db);
    const offer = seedOffer(db);
    const app = createApplication(db, {
      offerId: offer.id,
      contactType: "referral",
      applyReason: "deliberate_bet",
    });
    expect(app.contactType).toBe("referral");
    expect(app.applyReason).toBe("deliberate_bet");
  });

  it("leaves both unset when created without them, as from mail or the portal", () => {
    const db = memoryDb();
    seedSource(db);
    const offer = seedOffer(db);
    const app = createApplication(db, { offerId: offer.id });
    expect(app.contactType).toBeNull();
    expect(app.applyReason).toBeNull();
  });

  it("changes the contact later and notes it in the timeline", () => {
    const db = memoryDb();
    seedSource(db);
    const offer = seedOffer(db);
    const app = createApplication(db, { offerId: offer.id, contactType: "none" });
    const updated = setApplicationContact(db, app.id, "recruiter");
    expect(updated.contactType).toBe("recruiter");
    const events = offerTimeline(db, offer.id).filter((e) => e.kind === "contact");
    expect(events.map((e) => e.message)).toEqual(["Contact changed to Recruiter contacted"]);
  });

  it("writes nothing when the contact does not change", () => {
    const db = memoryDb();
    seedSource(db);
    const offer = seedOffer(db);
    const app = createApplication(db, { offerId: offer.id, contactType: "none" });
    setApplicationContact(db, app.id, "none");
    expect(offerTimeline(db, offer.id).filter((e) => e.kind === "contact")).toEqual([]);
  });
});

describe("applications missing details (apply-with-context D4)", () => {
  it("needs a contact, and a CV only when variants exist", () => {
    expect(missingDetails({ contactType: null, cvVariant: "master" }, true)).toBe(true);
    expect(missingDetails({ contactType: "none", cvVariant: null }, true)).toBe(true);
    expect(missingDetails({ contactType: "none", cvVariant: null }, false)).toBe(false);
    expect(missingDetails({ contactType: "referral", cvVariant: "master" }, true)).toBe(false);
  });

  it("counts open applications only", () => {
    const db = memoryDb();
    seedSource(db);
    const open = seedOffer(db);
    const closed = seedOffer(db);
    const complete = seedOffer(db);
    createApplication(db, { offerId: open.id });
    const c = createApplication(db, { offerId: closed.id });
    moveStage(db, c.id, "rejected");
    createApplication(db, { offerId: complete.id, contactType: "none" });
    expect(countOpenMissingDetails(db, false)).toBe(1);
  });
});

describe("response patterns by contact and reason (apply-with-context D5)", () => {
  it("groups by contact and reason, with Unknown and Not asked for the rest", () => {
    const db = memoryDb();
    seedSource(db);
    const a = seedOffer(db);
    const b = seedOffer(db);
    const c = seedOffer(db);
    createApplication(db, { offerId: a.id, contactType: "referral" });
    createApplication(db, {
      offerId: b.id,
      contactType: "none",
      applyReason: "deliberate_bet",
    });
    createApplication(db, { offerId: c.id });
    const dims = responsePatterns(db).dimensions;
    const values = (key: string) =>
      dims
        .find((d) => d.key === key)!
        .rows.map((r) => r.value)
        .sort();
    expect(values("contact")).toEqual(["None", "Referral", "Unknown"]);
    expect(values("reason")).toEqual(["Deliberate bet", "Not asked"]);
  });
});
