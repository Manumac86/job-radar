import { ELIGIBILITY_LABELS, type EligibilityStatus } from "@job-radar/core/eligibility";
import { cn } from "cn";
import { Badge } from "@/components/ui/badge";

// The label carries the meaning; the color only repeats it (work-eligibility D7).
const TONE: Record<EligibilityStatus, string> = {
  eligible: "text-muted-foreground",
  sponsorship_available: "border-status-shortlisted/40 text-status-shortlisted",
  likely_not_eligible: "border-status-applied/40 text-status-applied",
  not_eligible: "border-destructive/40 text-destructive",
};

export function EligibilityBadge({
  status,
  className,
}: {
  status: EligibilityStatus;
  className?: string;
}) {
  return (
    <Badge
      variant="outline"
      data-testid="eligibility-badge"
      className={cn("font-normal", TONE[status], className)}
    >
      {ELIGIBILITY_LABELS[status]}
    </Badge>
  );
}
