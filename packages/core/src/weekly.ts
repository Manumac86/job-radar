// The weekly plan (weekly-plan): week bounds in local time (D1), targets (D3) and the watch rule
// (D4). Pure: no database, no network, no model.
import { dayIn, zonedTimeToUtc } from "./time";

export interface WeeklyTargets {
  companies: number;
  applications: number;
  recruiters: number;
  decision_makers: number;
  peers: number;
  follow_ups: number;
  posts: number;
  comments: number;
}

/** The coaching plan's defaults (weekly-plan proposal). */
export const DEFAULT_WEEKLY_TARGETS: WeeklyTargets = {
  companies: 15,
  applications: 10,
  recruiters: 10,
  decision_makers: 10,
  peers: 5,
  follow_ups: 10,
  posts: 2,
  comments: 15,
};

export const WEEKLY_ROW_LABELS: Record<keyof WeeklyTargets, string> = {
  companies: "New target companies",
  applications: "Applications",
  recruiters: "Recruiter contacts",
  decision_makers: "Decision-maker contacts",
  peers: "Peer connections",
  follow_ups: "Follow-ups",
  posts: "Posts",
  comments: "Comments",
};

export interface Week {
  /** Monday, YYYY-MM-DD. */
  start: string;
  /** Sunday, YYYY-MM-DD. */
  end: string;
  /** The instants bounding the week in the time zone: [from, to). */
  from: Date;
  to: Date;
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function midnight(day: string, timeZone: string): Date {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return zonedTimeToUtc(y, m, d, 0, 0, timeZone);
}

/** The week (Monday to Sunday, local time) that contains `now`, or `back` weeks before it. */
export function weekOf(now: Date, timeZone: string, back = 0): Week {
  const today = dayIn(now, timeZone);
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const start = addDays(today, -weekday - 7 * back);
  const next = addDays(start, 7);
  return {
    start,
    end: addDays(start, 6),
    from: midnight(start, timeZone),
    to: midnight(next, timeZone),
  };
}

export interface WeekCounts {
  companies: number | null;
  applications: number;
  applicationsWithContact: number;
  recruiters: number | null;
  decision_makers: number | null;
  peers: number | null;
  follow_ups: number | null;
  posts: number;
  comments: number;
}

/** "16 applications, no outreach this week" when volume runs ahead of contact (D4). */
export function weeklyWatch(counts: WeekCounts, targets: WeeklyTargets): string | null {
  const outreach = (counts.recruiters ?? 0) + (counts.decision_makers ?? 0) + (counts.peers ?? 0);
  if (
    targets.applications > 0 &&
    counts.applications > 1.5 * targets.applications &&
    outreach === 0
  )
    return `${counts.applications} applications, no outreach this week`;
  return null;
}

export type PlanRow = keyof WeeklyTargets;
const OUTREACH: PlanRow[] = ["decision_makers", "recruiters", "peers"];

/** Share of the target done, 1 when there is no target. */
function pace(done: number, target: number): number {
  return target > 0 ? done / target : 1;
}

/**
 * The order of Today's plan rows (redesign D2): the outreach rows come first when they are
 * further behind the week's pace than applications; rows with a target of 0 are left out.
 */
export function planOrder(counts: WeekCounts, targets: WeeklyTargets): PlanRow[] {
  const outreachDone = OUTREACH.reduce((s, k) => s + (counts[k] ?? 0), 0);
  const outreachTarget = OUTREACH.reduce((s, k) => s + targets[k], 0);
  const behind =
    outreachTarget > 0 &&
    pace(outreachDone, outreachTarget) < pace(counts.applications, targets.applications);
  const order: PlanRow[] = behind
    ? [...OUTREACH, "follow_ups", "applications", "companies", "posts", "comments"]
    : ["applications", "follow_ups", ...OUTREACH, "companies", "posts", "comments"];
  return order.filter((k) => targets[k] > 0);
}
