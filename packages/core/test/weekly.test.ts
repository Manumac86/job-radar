import { describe, expect, it } from "vitest";
import {
  DEFAULT_WEEKLY_TARGETS,
  planOrder,
  weekOf,
  weeklyWatch,
  type WeekCounts,
} from "../src/weekly";
import { loadSeedProfile } from "./seed-profile";

describe("week bounds (weekly-plan D1)", () => {
  it("a Sunday evening belongs to its week, and Monday starts the next", () => {
    const tz = "Europe/Madrid";
    // Sunday 2026-12-20 23:30 in Madrid = 22:30 UTC.
    const sunday = weekOf(new Date("2026-12-20T22:30:00Z"), tz);
    expect(sunday).toMatchObject({ start: "2026-12-14", end: "2026-12-20" });
    expect(sunday.from.toISOString()).toBe("2026-12-13T23:00:00.000Z");
    expect(sunday.to.toISOString()).toBe("2026-12-20T23:00:00.000Z");
    // Monday 00:30 in Madrid.
    expect(weekOf(new Date("2026-12-20T23:30:00Z"), tz).start).toBe("2026-12-21");
    expect(weekOf(new Date("2026-12-20T23:30:00Z"), tz, 6).start).toBe("2026-11-09");
  });

  it("a week across the daylight-saving change is still Monday to Monday local", () => {
    // Europe/Madrid moves to summer time on Sunday 2027-03-28.
    const w = weekOf(new Date("2027-03-25T12:00:00Z"), "Europe/Madrid");
    expect(w).toMatchObject({ start: "2027-03-22", end: "2027-03-28" });
    expect(w.from.toISOString()).toBe("2027-03-21T23:00:00.000Z");
    expect(w.to.toISOString()).toBe("2027-03-28T22:00:00.000Z");
  });
});

describe("weekly targets (weekly-plan D3)", () => {
  it("defaults to the coaching plan when the profile has none", () => {
    expect(loadSeedProfile().preferences.weekly_plan).toEqual(DEFAULT_WEEKLY_TARGETS);
  });
});

describe("watch item (weekly-plan D4)", () => {
  const counts = (applications: number, peers: number): WeekCounts => ({
    companies: 0,
    applications,
    applicationsWithContact: 0,
    recruiters: 0,
    decision_makers: 0,
    peers,
    follow_ups: 0,
    posts: 0,
    comments: 0,
  });
  it("warns above 1.5 × the target with no outreach, and not at it or with outreach", () => {
    const t = DEFAULT_WEEKLY_TARGETS;
    expect(weeklyWatch(counts(16, 0), t)).toBe("16 applications, no outreach this week");
    expect(weeklyWatch(counts(15, 0), t)).toBeNull();
    expect(weeklyWatch(counts(4, 0), t)).toBeNull();
    expect(weeklyWatch(counts(16, 1), t)).toBeNull();
  });
});

describe("Today's plan order (redesign D2)", () => {
  const counts = (applications: number, recruiters: number): WeekCounts => ({
    companies: 0,
    applications,
    applicationsWithContact: 0,
    recruiters,
    decision_makers: 0,
    peers: 0,
    follow_ups: 0,
    posts: 0,
    comments: 0,
  });
  it("puts outreach first when it is further behind pace than applications", () => {
    const order = planOrder(counts(9, 2), DEFAULT_WEEKLY_TARGETS);
    expect(order.indexOf("recruiters")).toBeLessThan(order.indexOf("applications"));
    expect(order.slice(0, 3)).toEqual(["decision_makers", "recruiters", "peers"]);
  });
  it("keeps applications first when outreach is on pace, and drops rows with no target", () => {
    const t = { ...DEFAULT_WEEKLY_TARGETS, posts: 0 };
    const order = planOrder(counts(0, 0), t);
    expect(order[0]).toBe("applications");
    expect(order).not.toContain("posts");
  });
});
