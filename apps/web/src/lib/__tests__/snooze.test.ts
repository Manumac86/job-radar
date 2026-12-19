import { describe, expect, it } from "vitest";
import { snoozeUntilDate, snoozeUntilDays } from "../snooze";

describe("snooze until a day (redesign D5)", () => {
  const now = new Date("2026-12-17T22:30:00Z"); // 23:30 in Madrid
  it("returns local midnight N days ahead", () => {
    expect(snoozeUntilDays(3, now, "Europe/Madrid").toISOString()).toBe("2026-12-19T23:00:00.000Z");
    expect(snoozeUntilDays(1, now, "Europe/Madrid").toISOString()).toBe("2026-12-17T23:00:00.000Z");
  });

  it("accepts a future date and refuses a past or invalid one", () => {
    expect(snoozeUntilDate("2026-12-24", now, "Europe/Madrid")?.toISOString()).toBe(
      "2026-12-23T23:00:00.000Z",
    );
    expect(snoozeUntilDate("2026-12-01", now, "Europe/Madrid")).toBeNull();
    expect(snoozeUntilDate("next week", now, "Europe/Madrid")).toBeNull();
  });
});
