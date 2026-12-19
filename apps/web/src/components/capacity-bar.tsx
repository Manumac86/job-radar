// Committed hours against the weekly capacity, on Today and Metrics.
/** Committed hours as a hard budget: a ruled bar against the weekly capacity. */
export function CapacityBar({ committed, capacity }: { committed: number; capacity: number }) {
  const over = committed > capacity;
  const pctFill = capacity > 0 ? Math.min(100, (committed / capacity) * 100) : 0;
  return (
    <div className="min-w-0 px-4 py-3">
      <div className="text-xs text-muted-foreground">Committed hours</div>
      <div
        className="mt-1 text-2xl font-semibold tracking-tight tabular-nums"
        data-testid="stat-committed-hours"
      >
        {committed}/{capacity}
      </div>
      <div
        className="mt-2 h-1.5 w-full border border-foreground/25"
        role="meter"
        aria-label="Committed hours per week"
        aria-valuemin={0}
        aria-valuemax={capacity}
        aria-valuenow={committed}
      >
        <div
          className={over ? "h-full bg-destructive" : "h-full bg-foreground/70"}
          style={{ width: `${pctFill}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {over ? `${committed - capacity} h over the week` : "per week, active engagements"}
      </p>
    </div>
  );
}
