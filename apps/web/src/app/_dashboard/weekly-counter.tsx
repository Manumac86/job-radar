"use client";

import { Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { adjustWeekly } from "./weekly-actions";

/** − / + for a count the owner keeps by hand (posts, comments). */
export function WeeklyCounter({ field, label }: { field: "posts" | "comments"; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const change = (by: 1 | -1) =>
    start(async () => {
      const r = await adjustWeekly(field, by);
      if (!r.ok) toast.error(r.error);
      router.refresh();
    });
  return (
    <span className="inline-flex items-center gap-1">
      <Button
        size="icon"
        variant="ghost"
        className="size-6"
        aria-label={`One ${label} fewer`}
        disabled={pending}
        onClick={() => change(-1)}
      >
        <Minus className="size-3.5" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="size-6"
        aria-label={`One more ${label}`}
        disabled={pending}
        onClick={() => change(1)}
      >
        <Plus className="size-3.5" />
      </Button>
    </span>
  );
}
