// Today's view, from data already read (redesign group 6, job-dashboard "Today"): the weekly
// plan as the home's spine, with what is due today beside each row; then offers to review,
// interviews and what waits on others.
import {
  DEFAULT_WEEKLY_TARGETS,
  WEEKLY_ROW_LABELS,
  planOrder,
  weeklyWatch,
  type PlanRow,
  type WeekCounts,
  type WeeklyTargets,
} from "@job-radar/core/weekly";
import type { DueItem, TodayQueue } from "@job-radar/db";
import { AlertTriangle, Rss } from "lucide-react";
import Link from "next/link";
import { CapacityBar } from "@/components/capacity-bar";
import { ExampleProfileNotice } from "@/components/example-profile-notice";
import { PageHeader } from "@/components/page-header";
import { StartSession } from "@/components/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { WeeklyCounter } from "../_dashboard/weekly-counter";

const ROW_HINTS: Partial<Record<PlanRow, string>> = {
  decision_makers: "CTOs, heads of engineering, founders",
  companies: "companies that became targets",
};
const SHOWN = 3;

function DueList({ items }: { items: DueItem[] }) {
  return (
    <ul className="space-y-0.5">
      {items.slice(0, SHOWN).map((i) => (
        <li key={i.key}>
          <Link href={i.href} className="font-medium hover:underline">
            {i.label}
          </Link>{" "}
          <span className="text-muted-foreground">· {i.detail}</span>
        </li>
      ))}
      {items.length > SHOWN ? (
        <li className="text-muted-foreground">and {items.length - SHOWN} more</li>
      ) : null}
    </ul>
  );
}

export function TodayFirstRun({ example }: { example: boolean }) {
  return (
    <>
      <PageHeader title="Today" />
      <ExampleProfileNotice show={example} />
      <Card className="mx-auto max-w-xl text-center" data-testid="empty-state">
        <CardHeader>
          <Rss className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <CardTitle>No offers yet</CardTitle>
          <CardDescription>
            Enable a source to start collecting offers. Public sources (ATS job boards, Y
            Combinator, Hacker News, RemoteOK, We Work Remotely) need no account. Job-alert emails
            are read from the email accounts where you turn job alerts on (Settings → Email).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href="/sources">Go to Sources</Link>
          </Button>
        </CardContent>
      </Card>
    </>
  );
}

export interface TodayData {
  q: TodayQueue;
  counts: WeekCounts;
  targets: WeeklyTargets | null;
  possible: number;
  capacity: { committed: number; capacity: number; over: boolean } | null;
  committed: number;
  missing: number;
  usageLine: string;
  example: boolean;
  /** Conversations with a human this week (conversations-and-reposts). */
  conversations?: number;
  /** Active engagements, with their hours and rate (moved from the old dashboard). */
  engagements: {
    company: string;
    title: string;
    weeklyHours: number;
    rateMinor: number;
    currency: string;
    ratePeriod: string;
  }[];
}

export function TodayView({
  q,
  counts,
  targets,
  possible,
  capacity,
  committed,
  missing,
  usageLine,
  example,
  engagements,
  conversations,
}: TodayData) {
  // Without readable preferences the default targets lay the rows out (review of group 6).
  const plan = targets ?? DEFAULT_WEEKLY_TARGETS;
  const watch = weeklyWatch(counts, plan);
  const due: Partial<Record<PlanRow, DueItem[]>> = {
    decision_makers: q.people.decision_maker,
    recruiters: q.people.recruiter,
    peers: q.people.peer,
    follow_ups: q.followUps,
    companies: q.companies,
  };
  // A row hidden by a target of 0 still shows when something in it is due, so nothing counted
  // as due is hidden.
  const shown = planOrder(counts, plan);
  const order: PlanRow[] = [
    ...shown,
    ...(Object.keys(due) as PlanRow[]).filter((k) => !shown.includes(k) && due[k]?.length),
  ];
  // The session walks the rows in the order shown, then the offers to review.
  const sessionItems = [
    ...order.flatMap((k) => (due[k] ?? []).map((i) => ({ href: i.href, label: i.label }))),
    ...(q.offersToReview.count
      ? [{ href: "/offers?view=triage", label: `${q.offersToReview.count} offers to review` }]
      : []),
  ];
  return (
    <>
      <PageHeader
        title="Today"
        description={
          q.due ? `${q.due} ${q.due === 1 ? "thing" : "things"} due.` : "Nothing due right now."
        }
        actions={<StartSession items={sessionItems} />}
      />
      <ExampleProfileNotice show={example} />

      {watch ? (
        <p
          role="status"
          className="mb-4 flex items-center gap-2 rounded-md border border-warn/40 bg-warn-bg px-3 py-2 text-sm text-warn"
          data-testid="today-watch"
        >
          <AlertTriangle className="size-4" aria-hidden />
          {watch}
        </p>
      ) : null}
      {capacity?.over ? (
        <p
          role="status"
          className="mb-4 flex items-center gap-2 rounded-md border border-bad/40 px-3 py-2 text-sm text-bad"
          data-testid="capacity-warning"
        >
          <AlertTriangle className="size-4" aria-hidden />
          Over capacity: active engagements commit {capacity.committed} h/week; your capacity is{" "}
          {capacity.capacity} h/week.
        </p>
      ) : null}

      {!q.due && !q.interviews.length ? (
        <p className="mb-4 text-sm" data-testid="today-empty">
          Nothing due today
          {q.waiting
            ? `; ${q.waiting} ${q.waiting === 1 ? "application waits" : "applications wait"} on a reply`
            : ""}
          .{" "}
          <Link href="/offers" className="underline underline-offset-4">
            Browse offers
          </Link>
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full text-sm" data-testid="today-plan">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-3 py-2 font-medium">This week</th>
              <th className="px-3 py-2 font-medium">Target vs done</th>
              <th className="px-3 py-2 font-medium">Due today</th>
            </tr>
          </thead>
          <tbody>
            {order.map((k) => {
              const n = counts[k] ?? 0;
              const target = plan[k];
              const items = due[k] ?? [];
              return (
                <tr key={k} className="border-t align-top" data-testid={`today-row-${k}`}>
                  <td className="px-3 py-2">
                    <div className="font-medium">{WEEKLY_ROW_LABELS[k]}</div>
                    {ROW_HINTS[k] ? (
                      <div className="text-xs text-muted-foreground">{ROW_HINTS[k]}</div>
                    ) : null}
                  </td>
                  {target > 0 ? (
                    <td className="w-40 px-3 py-2">
                      <div className="h-1.5 rounded-full bg-muted" aria-hidden>
                        <div
                          className="h-1.5 rounded-full bg-primary"
                          style={{ width: `${Math.min(100, (n / target) * 100)}%` }}
                        />
                      </div>
                      <div className="mt-1 tabular-nums" data-testid="today-done">
                        {n} / {target}
                      </div>
                    </td>
                  ) : (
                    <td className="px-3 py-2 text-muted-foreground">no target</td>
                  )}
                  <td className="px-3 py-2">
                    {k === "posts" || k === "comments" ? (
                      <span className="text-muted-foreground">
                        Tracked by hand{" "}
                        <WeeklyCounter field={k} label={k === "posts" ? "post" : "comment"} />
                      </span>
                    ) : k === "applications" ? (
                      <span className="text-muted-foreground">
                        {counts.applications
                          ? `${counts.applicationsWithContact} of ${counts.applications} with a contact. `
                          : ""}
                        Apply where there is a contact inside.
                      </span>
                    ) : items.length ? (
                      <DueList items={items} />
                    ) : (
                      <span className="text-muted-foreground">Nothing due.</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {conversations !== undefined ? (
              <tr className="border-t align-top" data-testid="today-row-conversations">
                <td className="px-3 py-2">
                  <div className="font-medium">Conversations with a human</div>
                </td>
                <td className="px-3 py-2 text-muted-foreground">no target</td>
                <td className="px-3 py-2">
                  <span className="tabular-nums" data-testid="today-conversations">
                    {conversations}
                  </span>{" "}
                  <span className="text-muted-foreground">this week</span>
                </td>
              </tr>
            ) : null}
            <tr className="border-t align-top" data-testid="today-row-offers">
              <td className="px-3 py-2">
                <div className="font-medium">Offers to review</div>
                <div className="text-xs text-muted-foreground">
                  new, eligible, score {possible}+, not snoozed
                </div>
              </td>
              <td className="px-3 py-2 text-muted-foreground">no target</td>
              <td className="px-3 py-2">
                {q.offersToReview.count ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <span data-testid="today-offers-count">
                      {q.offersToReview.count} {q.offersToReview.count === 1 ? "offer" : "offers"}
                    </span>
                    {q.offersToReview.atTargets ? (
                      <span className="text-muted-foreground">
                        · {q.offersToReview.atTargets} at target companies
                      </span>
                    ) : null}
                    <Button asChild size="sm" variant="outline">
                      <Link href="/offers?view=triage">Triage {q.offersToReview.count}</Link>
                    </Button>
                  </span>
                ) : (
                  <span className="text-muted-foreground">Nothing new to review.</span>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {missing ? (
        <p className="mt-3 text-sm" data-testid="missing-details-count">
          <Link href="/pipeline?missing=1" className="underline underline-offset-4">
            {missing} {missing === 1 ? "application" : "applications"} missing details
          </Link>{" "}
          <span className="text-muted-foreground">(no CV sent or no contact recorded)</span>
        </p>
      ) : null}

      <div className="mt-6 grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <section className="rounded-md border bg-card p-4" aria-labelledby="today-interviews">
          <h2 id="today-interviews" className="text-sm font-semibold">
            Interviews in the next 7 days
          </h2>
          {q.interviews.length ? (
            <ul className="mt-2 space-y-1 text-sm" data-testid="upcoming-interviews">
              {q.interviews.map((i) => (
                <li key={i.key}>
                  <Link href={`/offers/${i.offerId}`} className="font-medium hover:underline">
                    {i.company}
                  </Link>{" "}
                  <span className="text-muted-foreground">
                    · {i.type.replace(/_/g, " ")}, {formatDate(i.at, true)} ·{" "}
                    {i.prep === "ready" ? "prep ready" : "no prep yet"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">None scheduled.</p>
          )}
        </section>
        <section className="rounded-md border bg-card p-4" aria-labelledby="today-waiting">
          <h2 id="today-waiting" className="text-sm font-semibold">
            Waiting on others
          </h2>
          <p className="mt-2 text-sm text-muted-foreground" data-testid="today-waiting">
            {q.waiting} {q.waiting === 1 ? "application" : "applications"} without a reply · nothing
            to do yet
          </p>
          {capacity ? (
            <div className="mt-3 -mx-4 border-t" data-testid="today-capacity">
              <CapacityBar committed={committed} capacity={capacity.capacity} />
              {engagements.length ? (
                <ul className="px-4 text-xs text-muted-foreground" data-testid="today-engagements">
                  {engagements.map((e) => (
                    <li key={`${e.company}-${e.title}`}>
                      {e.company}: {e.weeklyHours} h/week · {e.rateMinor / 100} {e.currency}/
                      {e.ratePeriod}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        {usageLine} · Totals and reply rates are on{" "}
        <Link href="/metrics" className="underline">
          Metrics
        </Link>
        ; offers ingested per day are on{" "}
        <Link href="/sources" className="underline">
          Sources
        </Link>
        .
      </p>
    </>
  );
}
