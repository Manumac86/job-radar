import type { ComponentProps, ReactNode } from "react";
import { cn } from "cn";

/*
 * Direction A, "Pass" (redesign D7): every entity card (offer, company, person) uses the same
 * four slots, like a wallet pass: a header with the title and facts, primary fields (the
 * verdicts), secondary fields (detail) and actions. One card grammar for the eye to learn.
 */

export function Pass({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="pass"
      className={cn(
        "min-w-0 overflow-hidden rounded-xl border bg-card text-card-foreground",
        className,
      )}
      {...props}
    />
  );
}

/** Title and facts, on the darker band at the top. */
export function PassHeader({
  title,
  facts,
  aside,
  className,
}: {
  title: ReactNode;
  facts?: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <header
      data-slot="pass-header"
      className={cn(
        "flex min-w-0 flex-wrap items-start justify-between gap-x-4 gap-y-1 border-b bg-muted/60 px-4 py-3 sm:px-5",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="font-display text-lg leading-tight break-words">{title}</div>
        {facts ? (
          <div className="mt-0.5 text-sm break-words text-muted-foreground">{facts}</div>
        ) : null}
      </div>
      {aside ? <div className="shrink-0">{aside}</div> : null}
    </header>
  );
}

/** One field: a small label over its value. */
export function PassField({
  label,
  children,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-slot="pass-field" className={cn("min-w-0 px-4 py-3 sm:px-5", className)}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 min-w-0 break-words">{children}</div>
    </div>
  );
}

/** The verdicts: up to three fields side by side, stacked on a phone. */
export function PassPrimary({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="pass-primary"
      className={cn(
        "grid divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0 [&>*]:border-border",
        className,
      )}
      {...props}
    />
  );
}

/** Detail fields: a denser row under the verdicts, two per row on a phone. */
export function PassSecondary({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="pass-secondary"
      className={cn("grid grid-cols-2 border-t text-sm sm:grid-cols-4", className)}
      {...props}
    />
  );
}

/** The actions, at the foot of the card. */
export function PassActions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="pass-actions"
      className={cn("flex flex-wrap items-center gap-2 border-t px-4 py-3 sm:px-5", className)}
      {...props}
    />
  );
}
