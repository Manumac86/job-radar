// fresh-offer-alert D5: the time from posting to applying says how many used the first-seen date.
import { describe, expect, it } from "vitest";
import { createApplication, responsePatterns } from "../src/index";
import { memoryDb, seedOffer, seedSource } from "./helpers";

const DAY = 86_400_000;

describe("response patterns: time from posting to applying", () => {
  it("uses first seen when the posted date is unknown, and counts those applications", () => {
    const db = memoryDb();
    seedSource(db);
    const applied = new Date("2026-11-20T10:00:00Z");
    // 2 with a posted date, 3 without (first seen 1 day before applying).
    for (const postedAt of [
      new Date(applied.getTime() - DAY),
      new Date(applied.getTime() - 10 * DAY),
    ]) {
      const o = seedOffer(db, { postedAt });
      createApplication(db, { offerId: o.id, at: applied });
    }
    for (let i = 0; i < 3; i++) {
      const o = seedOffer(db, { postedAt: null, firstSeenAt: new Date(applied.getTime() - DAY) });
      createApplication(db, { offerId: o.id, at: applied });
    }
    const speed = responsePatterns(db).dimensions.find((d) => d.key === "speed")!;
    expect(speed.note).toBe("3 of 5 by first-seen date (posting date unknown)");
    const rows = Object.fromEntries(speed.rows.map((r) => [r.value, r.applications]));
    expect(rows).toEqual({ "Within 2 days": 4, "After a week": 1 });
  });

  it("has no note when every offer has a posted date", () => {
    const db = memoryDb();
    seedSource(db);
    const o = seedOffer(db, { postedAt: new Date("2026-11-01T00:00:00Z") });
    createApplication(db, { offerId: o.id, at: new Date("2026-11-02T00:00:00Z") });
    const speed = responsePatterns(db).dimensions.find((d) => d.key === "speed")!;
    expect(speed.note).toBeUndefined();
    expect(responsePatterns(db).dimensions.every((d) => d.note === undefined)).toBe(true);
  });
});
