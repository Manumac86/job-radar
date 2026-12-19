"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { checkBoard } from "../actions";

/** The company's public board: what was read last, and "Check board" (ats-target-companies D5). */
export function BoardStatus({
  id,
  board,
  polling,
  sourceOn,
  readAt,
  openRoles,
  error,
}: {
  id: number;
  board: string | null;
  polling: boolean;
  /** Whether the ATS source itself is on (Sources); off, no run reads the board. */
  sourceOn: boolean;
  readAt: string | null;
  openRoles: number | null;
  error: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <section aria-labelledby="company-board" className="space-y-2" data-testid="board-status">
      <h2 id="company-board" className="text-sm font-semibold">
        Job board
      </h2>
      {board ? (
        <>
          <p className="text-sm">
            {board}
            {polling ? null : <span className="text-muted-foreground"> · not read on runs</span>}
          </p>
          {polling && !sourceOn ? (
            <p className="text-sm text-warn" data-testid="board-source-off">
              Its source is off, so runs do not read it yet. Turn it on under{" "}
              <Link href="/sources" className="underline">
                Sources
              </Link>
              .
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">
            {readAt
              ? error
                ? `Board read ${since(readAt)} · failed: ${error}`
                : `Board read ${since(readAt)} · ${openRoles ?? 0} open ${openRoles === 1 ? "role" : "roles"}`
              : "Not read yet."}
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await checkBoard(id);
                if (r.ok) toast.success(r.message ?? "Board read");
                else toast.error(r.error);
                router.refresh();
              })
            }
          >
            {pending ? "Checking…" : "Check board"}
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          Not polled: no supported board. Paste a Greenhouse, Lever, Ashby or Workable careers link
          above, or choose the ATS and its slug, then save.
        </p>
      )}
    </section>
  );
}

/** "just now", "5 minutes ago", "1 hour ago", "3 days ago". */
function since(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "just now";
  const [n, unit] =
    minutes < 60
      ? [minutes, "minute"]
      : minutes < 60 * 24
        ? [Math.round(minutes / 60), "hour"]
        : [Math.round(minutes / 1440), "day"];
  return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
}
