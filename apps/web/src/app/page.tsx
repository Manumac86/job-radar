// Today (redesign group 6, job-dashboard "Today"): reads the queue, the week and the capacity,
// and hands them to the view.
import { capacityStatus } from "@job-radar/core/pipeline";
import { appTimeZone } from "@job-radar/core/time";
import { weekOf } from "@job-radar/core/weekly";
import {
  activeEngagements,
  conversationsBetween,
  committedWeeklyHours,
  countOpenMissingDetails,
  hasAnyOffers,
  llmUsageByDay,
  weekCounts,
} from "@job-radar/db";
import { db } from "@/lib/db";
import { cvOptions, readPreferences, usingExampleProfile } from "@/lib/profile";
import { loadToday } from "@/lib/today";
import { TodayFirstRun, TodayView } from "./_today/today-view";

export default async function TodayPage() {
  const d = db();
  const example = usingExampleProfile();
  // First run: nothing collected yet, so explain how to start instead of showing empty rows.
  if (!hasAnyOffers(d)) return <TodayFirstRun example={example} />;
  const { prefs } = readPreferences();
  const tz = appTimeZone();
  const now = new Date();
  const committed = committedWeeklyHours(d);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(now);
  const usage = llmUsageByDay(d, today);
  const used = (k: string) =>
    usage.filter((u) => k.split(",").includes(u.kind)).reduce((s, u) => s + u.calls, 0);
  const caps = prefs?.scoring.daily_caps;
  return (
    <TodayView
      q={loadToday(d, prefs, now)}
      counts={weekCounts(d, weekOf(now, tz))}
      targets={prefs?.weekly_plan ?? null}
      possible={prefs?.scoring.thresholds.possible ?? 60}
      capacity={
        prefs && committed > 0
          ? capacityStatus(committed, prefs.engagement.weekly_capacity_hours)
          : null
      }
      committed={committed}
      missing={countOpenMissingDetails(d, cvOptions().length > 1)}
      usageLine={`LLM today: ${used("scoring,extraction")}/${caps?.scoring ?? "—"} scoring, ${used("drafting")}/${caps?.drafts ?? "—"} drafts, ${used("research")}/${caps?.research ?? "—"} research`}
      example={example}
      conversations={(() => {
        const w = weekOf(now, tz);
        return conversationsBetween(d, w.start, w.end);
      })()}
      engagements={activeEngagements(d).map((r) => ({
        company: r.offer.companyName,
        title: r.offer.title,
        weeklyHours: r.engagement.weeklyHours,
        rateMinor: r.engagement.rateMinor,
        currency: r.engagement.currency,
        ratePeriod: r.engagement.ratePeriod,
      }))}
    />
  );
}
