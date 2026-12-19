// The period figures that used to head the dashboard; they open Metrics now (redesign group 6).
import type { DashboardMetrics } from "@job-radar/db";
import { CapacityBar } from "@/components/capacity-bar";

/** One figure of the strip: a plate cell, not a card (no hero-metric tiles). */
export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="min-w-0 px-4 py-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className="mt-1 text-2xl font-semibold tracking-tight tabular-nums"
        data-testid={`stat-${label.toLowerCase().replace(/\s+/g, "-")}`}
      >
        {value}
      </div>
      {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function PeriodStrip({ m, capacity }: { m: DashboardMetrics; capacity: number | null }) {
  return (
    <div
      className="mb-8 grid grid-cols-2 divide-x divide-y rounded-md border bg-card md:grid-cols-4 md:divide-y-0 lg:grid-cols-7 [&>*]:border-border"
      data-testid="period-strip"
    >
      <Stat label="Offers" value={m.totals.offers} />
      <Stat label="Strong" value={m.totals.strong} hint="score 80+" />
      <Stat label="Possible" value={m.totals.possible} />
      <Stat
        label="Weak"
        value={m.totals.weak}
        hint={m.totals.unscored ? `${m.totals.unscored} not scored` : undefined}
      />
      <Stat label="Shortlisted" value={m.totals.shortlisted} />
      <Stat label="Applied" value={m.totals.applied} />
      {capacity !== null ? (
        <CapacityBar committed={m.committedHours} capacity={capacity} />
      ) : (
        <Stat
          label="Committed hours"
          value={m.committedHours}
          hint="per week, active engagements"
        />
      )}
    </div>
  );
}
