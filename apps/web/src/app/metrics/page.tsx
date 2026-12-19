import { homeCountryOf, marketLabel, type Market } from "@job-radar/core/eligibility";
import { capacityStatus } from "@job-radar/core/pipeline";
import { PeriodStrip } from "./period-strip";
import { WeeklyPlan } from "../_dashboard/weekly-plan";
import { RECRUITER_LENS_VERSION } from "@job-radar/core/version";
import {
  FUNNEL_STAGES,
  dashboardMetrics,
  listSources,
  listStages,
  mergeSourceFunnel,
  replyMetrics,
  responsePatterns,
  scoreCalibration,
  skyOffers,
  type ReplyRow,
} from "@job-radar/db";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BigFigure } from "@/components/big-figure";
import { CalibrationPanel } from "@/components/calibration-panel";
import { PageHeader } from "@/components/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { db } from "@/lib/db";
import { ENGAGEMENT_LABELS } from "@/lib/format";
import { readPreferences } from "@/lib/profile";
import { PeriodSelect } from "../_dashboard/period-select";
import { SkyChart } from "../_dashboard/sky-chart";

export const metadata: Metadata = { title: "Metrics" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const DAY = 86_400_000;
/** Below this many applications a grouping is an anecdote, not a pattern (job-dashboard spec). */
const ANECDOTE = 15;

const pct = (n: number) => `${Math.round(n * 100)}%`;
const share = (part: number, whole: number) => (whole ? part / whole : 0);

/** "+4 points against the previous 30 days", or nothing without a previous period. */
function trendPoints(now: number, before: number | null, days: number | null): string | null {
  if (before === null || days === null) return null;
  const diff = Math.round((now - before) * 100);
  if (diff === 0) return `Same as the previous ${days} days`;
  return `${diff > 0 ? "+" : ""}${diff} points against the previous ${days} days`;
}

function trendCount(now: number, before: number | null, days: number | null): string | null {
  if (before === null || days === null) return null;
  const diff = now - before;
  if (diff === 0) return `Same as the previous ${days} days`;
  return `${diff > 0 ? "+" : ""}${diff} against the previous ${days} days`;
}

/** A ruled section of the page: a heading, a line of context, then its content. */
function Section({
  title,
  description,
  testId,
  children,
}: {
  title: string;
  description?: ReactNode;
  testId?: string;
  children: ReactNode;
}) {
  const id = `metrics-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section aria-labelledby={id} data-testid={testId} className="min-w-0 border-t pt-5">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
      <div className="mt-3 min-w-0">{children}</div>
    </section>
  );
}

/** Reply rate per group, highest first, with the anecdote note under 15 applications. */
function ReplyTable({
  label,
  rows,
  total,
  conversed,
}: {
  label: string;
  rows: ReplyRow[];
  total: number;
  /** Applications that reached a conversation, by row (conversations-and-reposts D2). */
  conversed?: Record<string, number>;
}) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">No applications.</p>;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 pr-3 font-medium">{label}</th>
              <th className="py-1 pl-3 text-right font-medium">Applied</th>
              <th className="py-1 pl-3 text-right font-medium">Replied</th>
              <th className="py-1 pl-3 text-right font-medium">Reply rate</th>
              {conversed ? (
                <th className="py-1 pl-3 text-right font-medium">Conversation</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.value} className="border-t">
                <td className="py-1 pr-3">{r.value}</td>
                <td className="py-1 pl-3 text-right tabular-nums">{r.applications}</td>
                <td className="py-1 pl-3 text-right tabular-nums">{r.replied}</td>
                <td className="py-1 pl-3 text-right tabular-nums">{pct(r.rate)}</td>
                {conversed ? (
                  <td className="py-1 pl-3 text-right tabular-nums" data-testid="funnel-conversed">
                    {conversed[r.value] ?? 0}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total < ANECDOTE ? (
        <p className="mt-2 text-xs text-muted-foreground" data-testid="anecdote-note">
          Fewer than {ANECDOTE} applications: these figures are anecdotes, not patterns.
        </p>
      ) : null}
    </>
  );
}

/** A count over a period of `days`, per week, with one decimal. */
function perWeek(n: number, days: number): string {
  return (Math.round((n / days) * 70) / 10).toLocaleString("en-GB");
}

const SHORT: Record<string, string> = {
  applied: "Applied",
  screening_call: "Screen",
  technical_interview: "Tech",
  take_home: "Task",
  fit_interview: "Fit",
  final_interview: "Final",
  offer_received: "Offer",
};

export default async function MetricsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const all = sp["period"] === "all";
  const days = all ? null : (([7, 30, 90] as const).find((p) => String(p) === sp["period"]) ?? 30);
  const d = db();
  const now = new Date();
  const since = days ? new Date(now.getTime() - days * DAY) : undefined;
  const before = days ? new Date(now.getTime() - 2 * days * DAY) : undefined;
  const { prefs } = readPreferences();
  const homeCountry = prefs ? homeCountryOf(prefs.owner.base_location) : null;

  const current = replyMetrics(d, { since, homeCountry });
  const previous = days ? replyMetrics(d, { since: before, until: since, homeCountry }) : null;
  const header = (
    <PageHeader
      title="Metrics"
      description={days ? `Applications from the last ${days} days.` : "All applications."}
      actions={<PeriodSelect value={days ?? "all"} withAll />}
    />
  );
  // The empty state depends on any application existing, whatever the period.
  if (!replyMetrics(d).applications) {
    return (
      <>
        {header}
        <p className="max-w-prose text-sm text-muted-foreground" data-testid="metrics-empty">
          Metrics shows what gets a human to reply once you mark applications: the reply rate, how
          many went with a contact, replies by contact, market and eligibility, and whether the
          score predicts replies. Mark an offer as applied to start.
        </p>
      </>
    );
  }

  const replyRate = share(current.replied, current.applications);
  const contactShare = share(current.withContact, current.applications);
  const m = dashboardMetrics(d, { days: days ?? 3650, now });
  const capacity = prefs
    ? capacityStatus(m.committedHours, prefs.engagement.weekly_capacity_hours).capacity
    : null;
  const sources = listSources(d).map((s) => ({ id: s.id, name: s.name }));
  const sourceName = (id: string) => sources.find((s) => s.id === id)?.name ?? id;
  const stages = listStages(d);
  const stageLabel = (k: string) => stages.find((s) => s.key === k)?.label ?? k;
  const funnelStages = FUNNEL_STAGES.filter((s) => s !== "accepted" && s !== "applied");
  const bySource = mergeSourceFunnel(m.funnel, m.responses);
  const calibration = scoreCalibration(d, RECRUITER_LENS_VERSION);
  const calibrationMarkets = calibration.markets.map((c) => ({
    ...c,
    label: c.market === "all" ? "All markets" : marketLabel(c.market as Market, homeCountry),
  }));
  // All-time groupings: patterns need more data than one period usually has.
  const allPatterns = responsePatterns(d, { homeCountry });
  const patterns = allPatterns.dimensions.filter(
    (dim) => dim.key !== "cv" || dim.rows.some((r) => r.value !== "Unknown"),
  );
  const skyNow = new Date();
  const sky = skyOffers(d, { days: days ?? 90, now: skyNow });

  return (
    <>
      {header}
      <PeriodStrip m={m} capacity={capacity} />
      {prefs ? <WeeklyPlan targets={prefs.weekly_plan} /> : null}

      {/* The four top figures (redesign D7: big figures only here). */}
      <div
        className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-5"
        data-testid="top-figures"
        aria-label="Top figures"
        role="group"
      >
        <BigFigure
          // A rate needs a period: over all time the figure is the total (review of A-0051).
          label={days ? "Conversations a week" : "Conversations"}
          value={days ? perWeek(current.conversations, days) : current.conversations}
          trend={trendCount(current.conversations, previous?.conversations ?? null, days)}
        />
        <BigFigure
          label="Reply rate"
          value={current.applications ? pct(replyRate) : "—"}
          trend={
            trendPoints(
              replyRate,
              previous?.applications ? share(previous.replied, previous.applications) : null,
              days,
            ) ?? `${current.replied} of ${current.applications} applications`
          }
        />
        <BigFigure
          label="Sent with a contact"
          value={current.applications ? pct(contactShare) : "—"}
          trend={
            trendPoints(
              contactShare,
              previous?.applications ? share(previous.withContact, previous.applications) : null,
              days,
            ) ?? `${current.withContact} of ${current.applications}`
          }
        />
        <BigFigure
          label="To offers not eligible"
          value={current.ineligible.applications}
          trend={[
            `${current.ineligible.replied} replied`,
            trendCount(
              current.ineligible.applications,
              previous?.ineligible.applications ?? null,
              days,
            ),
          ]
            .filter(Boolean)
            .join(" · ")}
        />
        <BigFigure
          label="Applications"
          value={current.applications}
          trend={trendCount(current.applications, previous?.applications ?? null, days)}
        />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
        <Section
          title="Reply rate by contact"
          description="What a contact before applying changes."
          testId="reply-by-contact"
        >
          <ReplyTable label="Contact" rows={current.byContact} total={current.applications} />
        </Section>
        <Section
          title="Funnel by market"
          description="Applied, then any reply, then a conversation with a human. One call about several applications counts for each of them here, and once in Conversations a week."
          testId="funnel-by-market"
        >
          <ReplyTable
            label="Market"
            rows={current.byMarket}
            total={current.applications}
            conversed={current.conversedByMarket}
          />
        </Section>
        <Section title="Reply rate by eligibility" testId="reply-by-eligibility">
          <ReplyTable
            label="Eligibility"
            rows={current.byEligibility}
            total={current.applications}
          />
        </Section>
        <Section
          title="Score calibration"
          description="Screenings per score band, the previous scoring against the current one."
          testId="calibration-section"
        >
          <CalibrationPanel
            markets={calibrationMarkets}
            applications={calibration.applications}
            withCurrent={calibration.withCurrent}
          />
        </Section>
      </div>

      <div className="mt-8 space-y-8">
        <Section
          title="By source"
          description="Applications in the period that got a reply, the median days to the first reply, and how far they went."
          testId="source-funnel"
        >
          {bySource.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="funnel">
                <thead>
                  <tr className="text-left text-muted-foreground">
                    <th className="py-1 pr-3 font-medium">Source</th>
                    <th className="py-1 pl-3 text-right font-medium">Applied</th>
                    <th className="py-1 pl-3 text-right font-medium">Replied</th>
                    <th className="py-1 pl-3 text-right font-medium">Rate</th>
                    <th className="py-1 pl-3 text-right font-medium">Median days</th>
                    {funnelStages.map((s) => (
                      <th
                        key={s}
                        className="py-1 pl-3 text-right font-medium"
                        title={stageLabel(s)}
                      >
                        {SHORT[s] ?? stageLabel(s)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bySource.map((r) => (
                    <tr key={r.sourceId} className="border-t">
                      <td className="py-1 pr-3">{sourceName(r.sourceId)}</td>
                      <td className="py-1 pl-3 text-right tabular-nums">{r.applications}</td>
                      <td className="py-1 pl-3 text-right tabular-nums">{r.responded}</td>
                      <td className="py-1 pl-3 text-right tabular-nums">{pct(r.rate)}</td>
                      <td className="py-1 pl-3 text-right tabular-nums">
                        {r.medianDaysToFirstResponse === null
                          ? "—"
                          : r.medianDaysToFirstResponse.toFixed(1)}
                      </td>
                      {funnelStages.map((s) => (
                        <td key={s} className="py-1 pl-3 text-right tabular-nums">
                          {r.reached[s] ?? 0}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {/* The totals row, kept from the old dashboard funnel. */}
                  <tr className="border-t font-medium" data-testid="source-funnel-all">
                    <td className="py-1 pr-3">All</td>
                    <td className="py-1 pl-3 text-right tabular-nums">
                      {bySource.reduce((t, r) => t + r.applications, 0)}
                    </td>
                    <td className="py-1 pl-3 text-right tabular-nums">
                      {bySource.reduce((t, r) => t + r.responded, 0)}
                    </td>
                    <td className="py-1 pl-3 text-right tabular-nums">
                      {pct(
                        share(
                          bySource.reduce((t, r) => t + r.responded, 0),
                          bySource.reduce((t, r) => t + r.applications, 0),
                        ),
                      )}
                    </td>
                    <td className="py-1 pl-3 text-right">—</td>
                    {funnelStages.map((st) => (
                      <td key={st} className="py-1 pl-3 text-right tabular-nums">
                        {m.funnelAll[st] ?? 0}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No applications in this period.</p>
          )}
        </Section>

        <Section
          title="Open offers by score and age"
          description={
            <>
              New and shortlisted offers without an application. Larger stars score higher; ringed
              ones are shortlisted.{" "}
              <Link href="/offers" className="text-foreground underline">
                Open as a list
              </Link>
            </>
          }
        >
          <SkyChart offers={sky} days={days ?? 90} now={skyNow} />
        </Section>

        <details
          className="group border-t pt-5"
          data-testid="response-patterns"
          aria-label="What gets responses"
        >
          <summary className="cursor-pointer text-lg font-semibold">
            What gets responses{" "}
            <span className="text-sm font-normal text-muted-foreground">
              All {patterns.length} groupings, all applications ({allPatterns.total},{" "}
              {allPatterns.responded} with a reply)
            </span>
          </summary>
          <div className="mt-3">
            {allPatterns.total < ANECDOTE ? (
              <p className="mb-2 text-xs text-muted-foreground">
                Fewer than {ANECDOTE} applications: these figures are anecdotes, not patterns.
              </p>
            ) : null}
            {allPatterns.total ? (
              <Tabs defaultValue={patterns[0]?.key}>
                <TabsList className="mb-3 h-auto flex-wrap">
                  {patterns.map((dim) => (
                    <TabsTrigger key={dim.key} value={dim.key}>
                      {dim.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {patterns.map((dim) => (
                  <TabsContent key={dim.key} value={dim.key}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-muted-foreground">
                            <th className="py-1 pr-3 font-medium">{dim.label}</th>
                            <th className="py-1 pl-3 text-right font-medium">Applied</th>
                            <th className="py-1 pl-3 text-right font-medium">Responded</th>
                            <th className="py-1 pl-3 text-right font-medium">Interviews</th>
                            <th className="py-1 pl-3 text-right font-medium">Response rate</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dim.rows.map((r) => (
                            <tr key={r.value} className="border-t">
                              <td className="py-1 pr-3">
                                {dim.key === "source"
                                  ? sourceName(r.value)
                                  : dim.key === "engagement"
                                    ? (ENGAGEMENT_LABELS[r.value] ?? r.value)
                                    : r.value}
                              </td>
                              <td className="py-1 pl-3 text-right tabular-nums">
                                {r.applications}
                              </td>
                              <td className="py-1 pl-3 text-right tabular-nums">{r.responded}</td>
                              <td className="py-1 pl-3 text-right tabular-nums">{r.interviewed}</td>
                              <td className="py-1 pl-3 text-right tabular-nums">{pct(r.rate)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {dim.note ? (
                      <p className="mt-2 text-xs text-muted-foreground" data-testid="pattern-note">
                        {dim.note}
                      </p>
                    ) : null}
                  </TabsContent>
                ))}
              </Tabs>
            ) : (
              <p className="text-sm text-muted-foreground">No applications yet.</p>
            )}
          </div>
        </details>
      </div>
    </>
  );
}
