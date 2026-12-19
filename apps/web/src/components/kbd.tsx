import type { ComponentProps } from "react";
import { cn } from "cn";

/** A key cap: the key that triggers an action (redesign D4, D7). Decorative for screen readers. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      aria-hidden
      data-slot="kbd"
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border border-current/30 px-1 font-sans text-[11px] leading-none font-medium",
        className,
      )}
      {...props}
    />
  );
}
