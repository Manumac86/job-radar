// The weekly plan (weekly-plan): this week's targets against what was done, the watch item and
// the six previous weeks. Counted from records; no model and no network.
import { appTimeZone } from "@job-radar/core/time";
import {
  WEEKLY_ROW_LABELS,
  weekOf,
  weeklyWatch,
  type Week,
  type WeekCounts,
  type WeeklyTargets,
} from "@job-radar/core/weekly";
import { conversationsBetween, weekCounts } from "@job-radar/db";
import { AlertTriangle } from "lucide-react";
import { db } from "@/lib/db";
import { WeeklyCounter } from "./weekly-counter";

const ROWS = Object.keys(WEEKLY_ROW_LABELS) as (keyof WeeklyTargets)[];

function fmtDay(day: string) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function WeeklyPlan({ targets }: { targets: WeeklyTargets }) {
  const tz = appTimeZone();
  const now = new Date();
  const week = weekOf(now, tz);
  const history = [6, 5, 4, 3, 2, 1].map((back) => {
    const w = weekOf(now, tz, back);
    return {
      week: w,
      counts: weekCounts(db(), w),
      conversations: conversationsBetween(db(), w.start, w.end),
    };
  });
  return (
    <WeeklyPlanView
      targets={targets}
      week={week}
      counts={weekCounts(db(), week)}
      conversations={conversationsBetween(db(), week.start, week.end)}
      history={history}
    />
  );
}

/** The panel itself, from counts already read (unit-tested without a database). */
export function WeeklyPlanView({
  targets,
  week,
  counts,
  conversations,
  history,
}: {
  targets: WeeklyTargets;
  week: Week;
  counts: WeekCounts;
  /** Conversations with a human this week; no target (conversations-and-reposts). */
  conversations?: number;
  history: { week: Week; counts: WeekCounts; conversations?: number }[];
}) {
  const rows = ROWS.filter((k) => targets[k] > 0);
  const watch = weeklyWatch(counts, targets);
  const done = (c: WeekCounts, k: keyof WeeklyTargets) => c[k] ?? 0;
  return (
    <section aria-labelledby="weekly-plan" className="mb-8 space-y-3" data-testid="weekly-plan">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="weekly-plan" className="text-base font-semibold">
          This week
        </h2>
        <p className="text-sm text-muted-foreground">
          {fmtDay(week.start)} to {fmtDay(week.end)} · targets in Settings → Preferences
        </p>
      </div>
      {watch ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md bg-warn-bg px-3 py-2 text-sm text-warn"
          data-testid="weekly-watch"
        >
          <AlertTriangle className="size-4" aria-hidden />
          {watch}
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="px-3 py-2 font-medium">Target</th>
              <th className="px-3 py-2 text-right font-medium">Done</th>
              <th className="hidden px-3 py-2 font-medium sm:table-cell">
                <span className="sr-only">Progress</span>
              </th>
              {history.map((h) => (
                <th
                  key={h.week.start}
                  className="hidden px-2 py-2 text-right font-medium tabular-nums md:table-cell"
                >
                  {fmtDay(h.week.start)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((k) => {
              const n = done(counts, k);
              const pct = Math.min(100, Math.round((n / targets[k]) * 100));
              return (
                <tr key={k} className="border-t" data-testid={`weekly-${k}`}>
                  <td className="px-3 py-2">
                    {WEEKLY_ROW_LABELS[k]}
                    {k === "posts" || k === "comments" ? (
                      <WeeklyCounter field={k} label={k === "posts" ? "post" : "comment"} />
                    ) : null}
                    {k === "applications" && counts.applications ? (
                      <span className="ml-1 text-xs text-muted-foreground">
                        ({counts.applicationsWithContact} with a contact)
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums" data-testid="weekly-done">
                    {n}/{targets[k]}
                  </td>
                  <td className="hidden w-40 px-3 py-2 sm:table-cell">
                    <div className="h-1.5 rounded-full bg-muted" aria-hidden>
                      <div className="h-1.5 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  {history.map((h) => (
                    <td
                      key={h.week.start}
                      className="hidden px-2 py-2 text-right tabular-nums text-muted-foreground md:table-cell"
                    >
                      {done(h.counts, k)}
                    </td>
                  ))}
                </tr>
              );
            })}
            {conversations !== undefined ? (
              <tr className="border-t" data-testid="weekly-conversations">
                <td className="px-3 py-2">Conversations with a human</td>
                <td className="px-3 py-2 text-right tabular-nums" data-testid="weekly-done">
                  {conversations}
                </td>
                <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">no target</td>
                {history.map((h) => (
                  <td
                    key={h.week.start}
                    className="hidden px-2 py-2 text-right tabular-nums text-muted-foreground md:table-cell"
                  >
                    {h.conversations ?? "—"}
                  </td>
                ))}
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Contacts count each person once a week, from first messages in the contact log. The earlier
        columns are the six previous weeks, against today&apos;s targets.
      </p>
    </section>
  );
}
