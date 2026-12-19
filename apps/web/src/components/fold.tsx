"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "cn";

const KEY = (id: string) => `job-radar:fold:${id}`;

/**
 * A folded block of generated or long text (redesign D3): one summary line, opened on demand,
 * and remembered per block on this device. Storage may be unavailable; the fold still works.
 */
export function Fold({
  id,
  title,
  summary,
  children,
  testId,
  className,
}: {
  /** Stable per kind of block (e.g. "draft"), so the choice carries to the next offer. */
  id: string;
  title: ReactNode;
  summary?: ReactNode;
  children: ReactNode;
  testId?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    try {
      if (ref.current && localStorage.getItem(KEY(id)) === "open") ref.current.open = true;
    } catch {
      // No storage (private window): the block stays folded.
    }
  }, [id]);
  return (
    <details
      ref={ref}
      data-testid={testId}
      data-fold={id}
      className={cn("group min-w-0 border-t py-3", className)}
      onToggle={(e) => {
        try {
          localStorage.setItem(KEY(id), e.currentTarget.open ? "open" : "closed");
        } catch {
          // Not remembered; nothing else changes.
        }
      }}
    >
      <summary className="flex cursor-pointer list-none items-start gap-2 rounded-md [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="font-medium">{title}</span>
          {summary ? (
            <span className="line-clamp-2 text-sm text-muted-foreground group-open:hidden">
              {summary}
            </span>
          ) : null}
        </span>
      </summary>
      <div className="mt-3 min-w-0 pl-6">{children}</div>
    </details>
  );
}
