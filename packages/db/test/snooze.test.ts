import { describe, expect, it } from "vitest";
import {
  getOffer,
  listOffers,
  navCounts,
  offerTimeline,
  returnFromSnooze,
  setTriage,
  snoozeOffer,
  unsnoozeOffer,
} from "../src/index";
import { memoryDb, seedOffer, seedSource } from "./helpers";

const DAY = 86_400_000;

describe("snooze (redesign D5)", () => {
  it("keeps the triage state and leaves the offer out of the offers to review until the day", () => {
    const db = memoryDb();
    seedSource(db);
    const a = seedOffer(db);
    seedOffer(db);
    const now = new Date("2026-12-17T09:00:00Z");
    snoozeOffer(db, a.id, new Date(now.getTime() + 3 * DAY));
    expect(getOffer(db, a.id)?.triage).toBe("new");
    const list = listOffers(db, { snoozed: "exclude", now });
    expect(list.rows.map((r) => r.id)).not.toContain(a.id);
    expect(list.snoozedHidden).toBe(1);
    expect(listOffers(db, { snoozed: "only", now }).rows.map((r) => r.id)).toEqual([a.id]);
    // On the day it is back in the list, before the daily note is written.
    const later = new Date(now.getTime() + 3 * DAY + 1);
    expect(listOffers(db, { snoozed: "exclude", now: later }).rows.map((r) => r.id)).toContain(
      a.id,
    );
    expect(offerTimeline(db, a.id).map((e) => e.kind)).toContain("snoozed");
  });

  it("ends a snooze on request and notes it", () => {
    const db = memoryDb();
    seedSource(db);
    const a = seedOffer(db);
    snoozeOffer(db, a.id, new Date(Date.now() + 7 * DAY));
    unsnoozeOffer(db, a.id);
    expect(getOffer(db, a.id)?.snoozedUntil).toBeNull();
    expect(offerTimeline(db, a.id).at(-1)?.message).toBe("Snooze ended");
  });

  it("the daily pass notes the return of offers whose snooze ran out, once", () => {
    const db = memoryDb();
    seedSource(db);
    const due = seedOffer(db);
    const later = seedOffer(db);
    const now = new Date("2026-12-20T07:00:00Z");
    snoozeOffer(db, due.id, new Date("2026-12-20T00:00:00Z"));
    snoozeOffer(db, later.id, new Date("2026-12-25T00:00:00Z"));
    expect(returnFromSnooze(db, now)).toBe(1);
    expect(returnFromSnooze(db, now)).toBe(0);
    expect(offerTimeline(db, due.id).at(-1)?.message).toBe("Back from snooze");
    expect(getOffer(db, later.id)?.snoozedUntil).not.toBeNull();
  });

  it("leaves snoozed offers out of the rail count", () => {
    const db = memoryDb();
    seedSource(db);
    const a = seedOffer(db);
    seedOffer(db);
    snoozeOffer(db, a.id, new Date(Date.now() + DAY));
    expect(navCounts(db).offersToReview).toBe(1);
  });
});

describe("snooze and dismiss (redesign review)", () => {
  it("a dismissed offer is no longer snoozed", () => {
    const db = memoryDb();
    seedSource(db);
    const a = seedOffer(db);
    snoozeOffer(db, a.id, new Date(Date.now() + 3 * DAY));
    setTriage(db, a.id, "dismissed");
    expect(getOffer(db, a.id)?.snoozedUntil).toBeNull();
    expect(returnFromSnooze(db, new Date(Date.now() + 4 * DAY))).toBe(0);
  });
});
