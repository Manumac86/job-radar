import { getOffer, insertOffer, offerTimeline, snoozeOffer, upsertSource } from "@job-radar/db";
import { describe, expect, it } from "vitest";
import { backFromSnooze } from "../src/pipeline/jobs";
import { testContext } from "./helpers";

describe("daily snooze pass (redesign 3.2)", () => {
  it("notes the return on the day, with a fake clock and no model call", () => {
    const { db } = testContext();
    upsertSource(db, { id: "ashby", type: "ashby", name: "Ashby", enabled: true });
    const offer = insertOffer(db, {
      sourceId: "ashby",
      externalId: "snooze-1",
      sourceUrl: "https://jobs.example.invalid/snooze-1",
      title: "Snoozed Engineer",
      normalizedTitle: "snoozed engineer",
      companyName: "Fictional Co",
    });
    snoozeOffer(db, offer.id, new Date("2026-12-20T00:00:00+01:00"));
    expect(backFromSnooze(db, new Date("2026-12-19T23:00:00+01:00"))).toBe(0);
    expect(backFromSnooze(db, new Date("2026-12-20T00:03:00+01:00"))).toBe(1);
    expect(getOffer(db, offer.id)?.snoozedUntil).toBeNull();
    expect(offerTimeline(db, offer.id).at(-1)?.message).toBe("Back from snooze");
  });
});
