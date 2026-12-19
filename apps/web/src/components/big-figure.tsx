import type { ReactNode } from "react";
import { cn } from "cn";

/**
 * A large figure with its label and trend, kept from direction B for the four top figures on
 * Metrics only (redesign D7). Not for other screens.
 */
export function BigFigure({
  label,
  value,
  trend,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  /** A short trend in words, e.g. "up 3 points on last month". */
  trend?: ReactNode;
  className?: string;
}) {
  return (
    <div data-slot="big-figure" className={cn("min-w-0", className)}>
      <div className="text-sm font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-4xl leading-none tabular-nums sm:text-5xl">
        {value}
      </div>
      {trend ? <div className="mt-2 text-sm break-words text-muted-foreground">{trend}</div> : null}
    </div>
  );
}
