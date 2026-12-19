import { dashboardMetrics, listRuns, listSources } from "@job-radar/db";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { IngestChart } from "../_dashboard/ingest-chart";
import { SourceCard, type SourceView } from "./source-card";

const INGEST_DAYS = 30;

export const metadata: Metadata = { title: "Sources" };

export default function SourcesPage() {
  const d = db();
  // "Added by you" (offers imported from a link) is not a polled source.
  const sources: SourceView[] = listSources(d)
    .filter((s) => s.type !== "manual")
    .map((s) => {
      const runs = listRuns(d, s.id, 10);
      return {
        id: s.id,
        name: s.name,
        type: s.type,
        enabled: s.enabled,
        requiresLogin: s.requiresLogin,
        status: s.status,
        intervalMinutes: s.intervalMinutes,
        stoppedUntil: s.stoppedUntil ? formatDate(s.stoppedUntil, true) : null,
        running: runs[0]?.status === "running",
        runs: runs.map((r) => ({
          id: r.id,
          status: r.status,
          trigger: r.trigger,
          startedAt: formatDate(r.startedAt, true),
          found: r.found,
          newCount: r.newCount,
          filtered: r.filtered,
          duplicates: r.duplicates,
          error: r.error,
          log: r.log,
        })),
      };
    });
  // Offers ingested per day measure the radar, not the search (redesign D6).
  const now = new Date();
  const ingested = dashboardMetrics(d, { days: INGEST_DAYS, now }).ingestedPerDay;
  const days = Array.from({ length: INGEST_DAYS }, (_, i) =>
    new Date(now.getTime() - (INGEST_DAYS - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
  return (
    <>
      <PageHeader
        title="Sources"
        description="Public sources need no account. Logged-in sources are off by default and read-only."
      />
      <section
        aria-labelledby="ingested-title"
        className="mb-6 min-w-0 border-b pb-6"
        data-testid="ingested-per-day"
      >
        <h2 id="ingested-title" className="text-lg font-semibold">
          Offers ingested per day
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Last {INGEST_DAYS} days, by source, including filtered offers.
        </p>
        <div className="mt-3">
          <IngestChart
            points={ingested}
            sources={listSources(d).map((s) => ({ id: s.id, name: s.name }))}
            days={days}
          />
        </div>
      </section>
      <div className="grid gap-4" data-testid="sources">
        {sources.map((s) => (
          <SourceCard key={s.id} source={s} />
        ))}
      </div>
    </>
  );
}
