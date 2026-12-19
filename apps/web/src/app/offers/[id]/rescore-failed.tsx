import { AlertTriangle } from "lucide-react";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The error without its own closing period, so the note ends with exactly one. */
function sentence(error: string | null): string {
  return error?.trim().replace(/[.\s]+$/, "") || "unknown error";
}

/**
 * A rescore failed on an offer that already had a score (A-0075): the offer keeps its previous
 * score, and this says so, with the error and that score's date. An offer that never had a score
 * says "Scoring failed" instead, where its score would be.
 */
export function RescoreFailed({
  error,
  scoredAt,
  className,
}: {
  error: string | null;
  scoredAt: Date;
  className?: string;
}) {
  return (
    <p
      role="status"
      data-testid="rescore-failed"
      className={cn("flex items-start gap-2 text-sm text-destructive", className)}
    >
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        The last rescore failed: {sentence(error)}.{" "}
        <span className="text-muted-foreground">
          This is the score from {formatDate(scoredAt, true)}.
        </span>
      </span>
    </p>
  );
}
