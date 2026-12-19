// Today (targeted-search-redesign group 6, job-dashboard "Today"): what the owner can act on now,
// grouped by activity. Interviews are listed but not counted as due; waiting items are a count.
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import type { Db } from "../client";
import {
  CLOSING_STAGES,
  applications,
  companies,
  contactLog,
  customStages,
  people,
  type PersonKind,
  type TargetStatus,
} from "../schema";
import { listOffers } from "./offers";
import { outreachFollowUpsDue } from "./outreach";
import {
  followUpsDue,
  interviewsBetween,
  latestInterviewPreps,
  nextStepsDueBetween,
} from "./pipeline";

const DAY = 86_400_000;
/** Parked companies are set aside: nothing there is due (review of group 6). */
const ACTIVE_TARGET = ["researching", "contacted", "in_process"] as TargetStatus[];
/** A company counts as stalled after this many days in "researching" (Today, mockup B). */
export const RESEARCHING_STALE_DAYS = 7;

export interface DueItem {
  key: string;
  label: string;
  detail: string;
  href: string;
}

export interface TodayQueue {
  /** People to contact or follow up, per kind (only kinds the plan has rows for). */
  people: Record<"decision_maker" | "recruiter" | "peer", DueItem[]>;
  followUps: DueItem[];
  companies: DueItem[];
  offersToReview: { count: number; atTargets: number };
  interviews: {
    key: string;
    offerId: number;
    company: string;
    title: string;
    type: string;
    at: Date;
    prep: "ready" | "none";
  }[];
  waiting: number;
  /** Everything due, as counted on the rail (interviews and waiting excluded). */
  due: number;
}

export function todayQueue(
  db: Db,
  opts: {
    now?: Date;
    /** End of today in the owner's zone. */
    endOfToday: Date;
    /** Today, YYYY-MM-DD in the owner's zone. */
    today: string;
    possibleThreshold: number;
    followUpDays: number[];
    outreachFollowUpDays: number | null;
    /** Only the due count matters (the rail): read one offer row instead of the list. */
    countOnly?: boolean;
  },
): TodayQueue {
  const now = opts.now ?? new Date();

  // People: an outreach follow-up due, then people at target companies never contacted.
  const byKind: TodayQueue["people"] = { decision_maker: [], recruiter: [], peer: [] };
  const seen = new Set<number>();
  if (opts.outreachFollowUpDays)
    for (const c of outreachFollowUpsDue(db, opts.outreachFollowUpDays, opts.today, {
      includeReminded: true,
    })) {
      const p = db.select().from(people).where(eq(people.id, c.personId)).get();
      const kind = p?.kind;
      if (!p || !kind || kind === "other" || seen.has(p.id)) continue;
      seen.add(p.id);
      byKind[kind].push({
        key: `person:${p.id}`,
        label: p.name,
        detail: `${[p.role, c.companyName].filter(Boolean).join(", ")} · no reply since ${c.occurredOn}`,
        href: p.companyId ? `/companies/${p.companyId}` : "/people",
      });
    }
  const fresh = db
    .select({ person: people, company: companies.name })
    .from(people)
    .innerJoin(companies, eq(companies.id, people.companyId))
    .where(
      and(
        inArray(companies.targetStatus, ACTIVE_TARGET),
        inArray(people.kind, ["decision_maker", "recruiter", "peer"] satisfies PersonKind[]),
        sql`not exists (select 1 from ${contactLog} l where l.person_id = ${people.id})`,
      ),
    )
    .orderBy(people.createdAt)
    .all();
  for (const r of fresh) {
    const kind = r.person.kind as "decision_maker" | "recruiter" | "peer";
    if (seen.has(r.person.id)) continue;
    seen.add(r.person.id);
    byKind[kind].push({
      key: `person:${r.person.id}`,
      label: r.person.name,
      detail: `${[r.person.role, r.company].filter(Boolean).join(", ")} · not contacted yet`,
      href: `/companies/${r.person.companyId}`,
    });
  }

  // Follow-ups: next steps due today or overdue, then applications the follow-up rules flag.
  // Steps on closed applications (rejected, withdrawn…) are not actionable.
  const closing = new Set<string>([
    ...CLOSING_STAGES,
    ...db
      .select({ key: customStages.key })
      .from(customStages)
      .where(eq(customStages.isClosing, true))
      .all()
      .map((s) => s.key),
  ]);
  const steps = nextStepsDueBetween(db, new Date(0), opts.endOfToday).filter(
    (r) => !closing.has(r.application.stage),
  );
  const followUps: DueItem[] = steps.map((r) => ({
    key: `step:${r.step.id}`,
    label: r.offer.companyName,
    detail: `${r.step.description} · due ${r.step.dueAt?.toISOString().slice(0, 10) ?? "today"}`,
    href: `/offers/${r.offer.id}`,
  }));
  const stepApps = new Set(steps.map((r) => r.application.id));
  const flaggedApps = new Set(stepApps);
  for (const r of followUpsDue(db, opts.followUpDays, now)) {
    if (stepApps.has(r.application.id)) continue;
    flaggedApps.add(r.application.id);
    followUps.push({
      key: `follow:${r.application.id}`,
      label: r.offer.companyName,
      detail: `no news for ${Math.floor((now.getTime() - r.application.lastActivityAt.getTime()) / DAY)} days`,
      href: `/offers/${r.offer.id}`,
    });
  }

  // Target companies still "researching" after a week.
  const companiesDue: DueItem[] = db
    .select()
    .from(companies)
    .where(
      and(
        eq(companies.targetStatus, "researching"),
        lt(companies.updatedAt, new Date(now.getTime() - RESEARCHING_STALE_DAYS * DAY)),
      ),
    )
    .orderBy(companies.updatedAt)
    .all()
    .map((c) => ({
      key: `company:${c.id}`,
      label: c.name,
      detail: `researching for over ${RESEARCHING_STALE_DAYS} days`,
      href: `/companies/${c.id}`,
    }));

  const review = listOffers(db, {
    triage: ["new"],
    applied: "exclude",
    ineligible: "exclude",
    snoozed: "exclude",
    minScore: opts.possibleThreshold,
    limit: opts.countOnly ? 1 : 500,
    now,
  });
  const targetIds = new Set(
    db
      .select({ id: companies.id })
      .from(companies)
      .where(inArray(companies.targetStatus, ACTIVE_TARGET))
      .all()
      .map((c) => c.id),
  );
  const atTargets = review.rows.filter((o) => o.companyId && targetIds.has(o.companyId)).length;

  const preps = latestInterviewPreps(db);
  const interviews = interviewsBetween(db, now, new Date(now.getTime() + 7 * DAY)).map((r) => ({
    key: `interview:${r.interview.id}`,
    offerId: r.offer.id,
    company: r.offer.companyName,
    title: r.offer.title,
    type: r.interview.type,
    at: r.interview.scheduledAt,
    prep: preps.has(r.application.id) ? ("ready" as const) : ("none" as const),
  }));

  const waiting = db
    .select({ id: applications.id })
    .from(applications)
    .where(eq(applications.stage, "applied"))
    .all()
    .filter((a) => !flaggedApps.has(a.id)).length;

  const peopleDue = byKind.decision_maker.length + byKind.recruiter.length + byKind.peer.length;
  return {
    people: byKind,
    followUps,
    companies: companiesDue,
    offersToReview: { count: review.total, atTargets },
    interviews,
    waiting,
    due: peopleDue + followUps.length + companiesDue.length + review.total,
  };
}
