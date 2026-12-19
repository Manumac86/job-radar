import { describe, expect, it } from "vitest";
import {
  addContact,
  markContactReminded,
  moveStage,
  updateCompany,
  addInterview,
  addTargetCompany,
  createApplication,
  createPerson,
  insertOffer,
  recordScore,
  setNextStep,
  setPersonKind,
  todayQueue,
  upsertCompany,
} from "../src/index";
import { memoryDb, seedSource } from "./helpers";

const now = new Date("2026-12-17T10:00:00Z");
const opts = {
  now,
  endOfToday: new Date("2026-12-17T23:00:00Z"),
  today: "2026-12-17",
  possibleThreshold: 60,
  followUpDays: [7],
  outreachFollowUpDays: 5,
};
const day = 86_400_000;

function offer(db: ReturnType<typeof memoryDb>, company: string, overall: number | null) {
  const c = upsertCompany(db, { name: company, normalizedName: company.toLowerCase() });
  const o = insertOffer(db, {
    sourceId: "greenhouse",
    externalId: `${company}-${Math.random()}`,
    sourceUrl: "https://jobs.example.invalid/1",
    title: "Fictional Engineer",
    normalizedTitle: "fictional engineer",
    companyId: c.id,
    companyName: company,
  });
  if (overall !== null)
    recordScore(db, {
      offerId: o.id,
      overall,
      modelOverall: overall,
      skillsFit: overall,
      seniorityFit: overall,
      rateFit: overall,
      locationFit: overall,
      engagementFit: overall,
      scoreClass: overall >= 80 ? "strong" : overall >= 60 ? "possible" : "weak",
      rationale: "Fictional fit.",
      model: "seed",
    });
  return o;
}

describe("Today queue (redesign 6.1)", () => {
  it("counts what the owner can act on: due steps, follow-ups, people, offers; not interviews", () => {
    const db = memoryDb();
    seedSource(db);
    // Offers to review: two at or above "possible", one weak, one already applied.
    offer(db, "Contoso", 84);
    offer(db, "Fabrikam", 62);
    offer(db, "Adatum", 40);
    const applied = offer(db, "Northwind", 90);
    const a1 = createApplication(db, {
      offerId: applied.id,
      at: new Date(now.getTime() - 9 * day),
    });
    // A next step due yesterday on another application, and an interview on Thursday.
    const stepped = offer(db, "Tailspin", 70);
    const a2 = createApplication(db, { offerId: stepped.id, at: now });
    setNextStep(db, a2.id, {
      description: "Send the thank-you note",
      dueAt: new Date(now.getTime() - day),
    });
    addInterview(db, a2.id, {
      type: "technical",
      scheduledAt: new Date(now.getTime() + 1 * day),
      timeZone: "Europe/Madrid",
    });
    // A third application, quiet but not due yet: waiting on others.
    createApplication(db, { offerId: offer(db, "Litware", 75).id, at: now });
    // A decision maker at a target company, never contacted; a recruiter with no reply in 6 days.
    const target = addTargetCompany(db, { name: "Woodgrove", normalizedName: "woodgrove" }).company;
    const field = { linkedinUrl: null, email: null, phone: null, other: null, note: null };
    const mira = createPerson(db, {
      name: "Mira Castell",
      role: "VP Engineering",
      company: target.name,
      ...field,
    });
    setPersonKind(db, mira.id, "decision_maker");
    const ana = createPerson(db, {
      name: "Ana Ruiz",
      role: "Talent",
      company: "Proseware",
      ...field,
    });
    setPersonKind(db, ana.id, "recruiter");
    addContact(db, {
      personId: ana.id,
      occurredOn: "2026-12-11",
      channel: "linkedin",
      kind: "first_message",
    });

    const q = todayQueue(db, opts);
    expect(q.people.decision_maker.map((p) => p.label)).toEqual(["Mira Castell"]);
    expect(q.people.recruiter.map((p) => [p.label, p.detail])).toEqual([
      ["Ana Ruiz", "Talent, Proseware · no reply since 2026-12-11"],
    ]);
    expect(q.followUps.map((f) => f.label)).toEqual(["Tailspin", "Northwind"]);
    expect(q.offersToReview.count).toBe(2);
    expect(q.interviews.map((i) => [i.company, i.prep])).toEqual([["Tailspin", "none"]]);
    expect(q.waiting).toBe(1);
    // 2 people + 2 follow-ups + 2 offers; the interview is listed, not counted.
    expect(q.due).toBe(6);
    expect(a1.id).toBeGreaterThan(0);
  });

  it("nothing due on an empty database", () => {
    const q = todayQueue(memoryDb(), opts);
    expect(q.due).toBe(0);
    expect(q.interviews).toEqual([]);
  });
});

describe("Today queue, review follow-ups (redesign group 6)", () => {
  const field = { linkedinUrl: null, email: null, phone: null, other: null, note: null };
  it("a follow-up stays due after the worker's reminder until a reply is logged", () => {
    const db = memoryDb();
    const ana = createPerson(db, {
      name: "Ana Ruiz",
      role: "Talent",
      company: "Proseware",
      ...field,
    });
    setPersonKind(db, ana.id, "recruiter");
    const first = addContact(db, {
      personId: ana.id,
      occurredOn: "2026-12-11",
      channel: "linkedin",
      kind: "first_message",
    });
    markContactReminded(db, first.id);
    expect(todayQueue(db, opts).people.recruiter.map((p) => p.label)).toEqual(["Ana Ruiz"]);
    addContact(db, {
      personId: ana.id,
      occurredOn: "2026-12-16",
      channel: "linkedin",
      kind: "reply",
    });
    expect(todayQueue(db, opts).people.recruiter).toEqual([]);
  });

  it("people at a parked company are not due, and off means no outreach follow-ups", () => {
    const db = memoryDb();
    const target = addTargetCompany(db, { name: "Woodgrove", normalizedName: "woodgrove" }).company;
    const mira = createPerson(db, {
      name: "Mira Castell",
      role: "CTO",
      company: target.name,
      ...field,
    });
    setPersonKind(db, mira.id, "decision_maker");
    expect(todayQueue(db, opts).people.decision_maker).toHaveLength(1);
    updateCompany(db, target.id, { targetStatus: "parked" });
    expect(todayQueue(db, opts).people.decision_maker).toEqual([]);
    const ana = createPerson(db, {
      name: "Ana Ruiz",
      role: "Talent",
      company: "Proseware",
      ...field,
    });
    setPersonKind(db, ana.id, "recruiter");
    addContact(db, {
      personId: ana.id,
      occurredOn: "2026-12-01",
      channel: "email",
      kind: "first_message",
    });
    expect(todayQueue(db, { ...opts, outreachFollowUpDays: null }).people.recruiter).toEqual([]);
  });

  it("a next step on a closed application is not due", () => {
    const db = memoryDb();
    seedSource(db);
    const app = createApplication(db, { offerId: offer(db, "Tailspin", 70).id, at: now });
    setNextStep(db, app.id, { description: "Chase", dueAt: new Date(now.getTime() - day) });
    expect(todayQueue(db, opts).followUps).toHaveLength(1);
    moveStage(db, app.id, "rejected");
    expect(todayQueue(db, opts).followUps).toEqual([]);
  });
});
