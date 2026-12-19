"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { rescoreOffer } from "./actions";

/** Every 3 s for the first minute, then every 30 s: a paused queue can wait until midnight. */
const QUICK_MS = 3_000;
const QUICK_TICKS = 20;
const SLOW_MS = 30_000;

/**
 * Rescores this one offer (A-0073), through the scoring queue: within the daily budget and after a
 * pause, like any other scoring. While it waits or is being scored, the page refreshes itself
 * until the score lands. Filtered offers are never scored, so they have no Rescore.
 */
export function RescoreButton({
  offerId,
  scoreStatus,
  filtered,
}: {
  offerId: number;
  scoreStatus: string;
  filtered: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const awaiting = scoreStatus === "awaiting_score" || scoreStatus === "scoring";

  useEffect(() => {
    if (!awaiting) return;
    let ticks = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      router.refresh();
      ticks++;
      timer = setTimeout(tick, ticks < QUICK_TICKS ? QUICK_MS : SLOW_MS);
    };
    timer = setTimeout(tick, QUICK_MS);
    return () => clearTimeout(timer);
  }, [awaiting, router]);

  if (filtered) return null;
  if (awaiting)
    return (
      <span className="text-xs text-muted-foreground" data-testid="rescore-state">
        Awaiting score
      </span>
    );
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await rescoreOffer(offerId);
          if (r.ok) toast.success(r.message ?? "Queued for scoring");
          else toast.error(r.error);
          router.refresh();
        })
      }
    >
      <RefreshCw aria-hidden /> Rescore
    </Button>
  );
}
