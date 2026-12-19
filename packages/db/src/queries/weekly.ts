// The weekly plan's counts (weekly-plan D2): companies that became targets, applications,
// distinct people with a first message by kind, follow-ups, and the manual counts.
import type { Week, WeekCounts } from "@job-radar/core/weekly";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { Db } from "../client";
import { applications, companyEvents, weeklyManualCounts } from "../schema";

export function manualCounts(db: Db, weekStart: string): { posts: number; comments: number } {
  const row = db
    .select()
    .from(weeklyManualCounts)
    .where(eq(weeklyManualCounts.weekStart, weekStart))
    .get();
  return { posts: row?.posts ?? 0, comments: row?.comments ?? 0 };
}

/** Raises or lowers a manual count, never below zero. Returns the new counts. */
export function adjustManualCount(
  db: Db,
  weekStart: string,
  field: "posts" | "comments",
  by: number,
): { posts: number; comments: number } {
  const now = manualCounts(db, weekStart);
  const next = { ...now, [field]: Math.max(0, now[field] + Math.trunc(by)) };
  db.insert(weeklyManualCounts)
    .values({ weekStart, ...next })
    .onConflictDoUpdate({
      target: weeklyManualCounts.weekStart,
      set: { ...next, updatedAt: new Date() },
    })
    .run();
  return next;
}

export function weekCounts(db: Db, week: Week): WeekCounts {
  const companies = db
    .select({ n: sql<number>`count(distinct ${companyEvents.companyId})` })
    .from(companyEvents)
    .where(
      and(
        eq(companyEvents.kind, "targeted"),
        gte(companyEvents.at, week.from),
        lt(companyEvents.at, week.to),
      ),
    )
    .get();
  const apps = db
    .select({
      n: sql<number>`count(*)`,
      withContact: sql<number>`sum(case when ${applications.contactType} is not null and ${applications.contactType} != 'none' then 1 else 0 end)`,
    })
    .from(applications)
    .where(and(gte(applications.appliedAt, week.from), lt(applications.appliedAt, week.to)))
    .get();
  // Distinct people per kind with a first message this week; a follow-up is counted apart.
  const byKind = db.$client
    .prepare(
      `select p.kind as kind, count(distinct l.person_id) as n
       from contact_log l join people p on p.id = l.person_id
       where l.kind = 'first_message' and l.occurred_on >= ? and l.occurred_on <= ?
       group by p.kind`,
    )
    .all(week.start, week.end) as { kind: string | null; n: number }[];
  const followUps = db.$client
    .prepare(
      `select count(*) as n from contact_log
       where kind = 'follow_up' and occurred_on >= ? and occurred_on <= ?`,
    )
    .get(week.start, week.end) as { n: number };
  const kind = (k: string) => byKind.find((r) => r.kind === k)?.n ?? 0;
  const manual = manualCounts(db, week.start);
  return {
    companies: companies?.n ?? 0,
    applications: apps?.n ?? 0,
    applicationsWithContact: apps?.withContact ?? 0,
    recruiters: kind("recruiter"),
    decision_makers: kind("decision_maker"),
    peers: kind("peer"),
    follow_ups: followUps.n,
    posts: manual.posts,
    comments: manual.comments,
  };
}
