import { weekOf } from "@job-radar/core/weekly";
import { describe, expect, it } from "vitest";
import {
  addContact,
  addTargetCompany,
  adjustManualCount,
  createApplication,
  createPerson,
  insertOffer,
  manualCounts,
  setPersonKind,
  upsertCompany,
  weekCounts,
} from "../src/index";
import { memoryDb, seedSource } from "./helpers";

const tz = "Europe/Madrid";
// Wednesday 2026-12-16, noon in Madrid: the week is 14–20 December.
const now = new Date("2026-12-16T11:00:00Z");
const week = weekOf(now, tz);
const lastWeek = weekOf(now, tz, 1);

function offerAt(db: ReturnType<typeof memoryDb>, name: string) {
  const c = upsertCompany(db, { name, normalizedName: name.toLowerCase() });
  return insertOffer(db, {
    sourceId: "greenhouse",
    externalId: `${name}-${Math.random()}`,
    sourceUrl: "https://jobs.example.invalid/1",
    title: "Fictional Engineer",
    normalizedTitle: "fictional engineer",
    companyId: c.id,
    companyName: name,
  });
}

function person(
  db: ReturnType<typeof memoryDb>,
  name: string,
  kind: "recruiter" | "decision_maker" | "peer",
) {
  const p = createPerson(db, {
    name,
    role: null,
    company: "Contoso",
    linkedinUrl: null,
    email: null,
    phone: null,
    other: null,
    note: null,
  });
  setPersonKind(db, p.id, kind);
  return p;
}

describe("weekly counts (weekly-plan D2)", () => {
  it("counts companies, applications, distinct people per kind and follow-ups in the week", () => {
    const db = memoryDb();
    seedSource(db);
    for (const n of ["Aimco 1", "Aimco 2", "Aimco 3", "Aimco 4"])
      addTargetCompany(db, { name: n, normalizedName: n.toLowerCase() });
    createApplication(db, {
      offerId: offerAt(db, "Fabrikam").id,
      at: now,
      contactType: "recruiter",
    });
    createApplication(db, { offerId: offerAt(db, "Adatum").id, at: now, contactType: "none" });
    createApplication(db, { offerId: offerAt(db, "Litware").id, at: now });
    // Applied last week, recorded now: it belongs to last week.
    createApplication(db, {
      offerId: offerAt(db, "Northwind").id,
      at: new Date("2026-12-09T10:00:00Z"),
    });
    const r1 = person(db, "Ana Recruiter", "recruiter");
    const r2 = person(db, "Ben Recruiter", "recruiter");
    const dm = person(db, "Cy Decider", "decision_maker");
    for (const p of [r1, r2, dm])
      addContact(db, {
        personId: p.id,
        occurredOn: "2026-12-15",
        channel: "linkedin",
        kind: "first_message",
      });
    // A second first message and a follow-up to the same recruiter: one recruiter, one follow-up.
    addContact(db, {
      personId: r1.id,
      occurredOn: "2026-12-16",
      channel: "email",
      kind: "first_message",
    });
    addContact(db, {
      personId: r1.id,
      occurredOn: "2026-12-16",
      channel: "email",
      kind: "follow_up",
    });
    // Outside the week.
    addContact(db, {
      personId: r2.id,
      occurredOn: "2026-12-21",
      channel: "email",
      kind: "follow_up",
    });

    // Companies became targets "now" in real time; count them against the current real week.
    expect(weekCounts(db, weekOf(new Date(), tz)).companies).toBe(4);
    expect(weekCounts(db, week)).toMatchObject({
      applications: 3,
      applicationsWithContact: 1,
      recruiters: 2,
      decision_makers: 1,
      peers: 0,
      follow_ups: 1,
    });
    expect(weekCounts(db, lastWeek)).toMatchObject({ applications: 1, recruiters: 0 });
  });

  it("manual counts go up and down, never below zero, per week", () => {
    const db = memoryDb();
    expect(adjustManualCount(db, week.start, "comments", 1)).toEqual({ posts: 0, comments: 1 });
    adjustManualCount(db, week.start, "posts", -3);
    expect(manualCounts(db, week.start)).toEqual({ posts: 0, comments: 1 });
    expect(manualCounts(db, lastWeek.start)).toEqual({ posts: 0, comments: 0 });
    expect(weekCounts(db, week).comments).toBe(1);
  });
});
