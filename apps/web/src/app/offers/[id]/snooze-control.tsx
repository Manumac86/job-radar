"use client";

import { AlarmClock, AlarmClockOff } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SNOOZE_CHOICES } from "@/lib/snooze";
import { snoozeOfferAction, unsnoozeOfferAction, type ActionResult } from "./actions";

/**
 * Snooze an offer until a day (redesign D5): it keeps its state and leaves the offers to review
 * until then. A snoozed offer offers "Unsnooze" instead.
 */
export function SnoozeControl({
  offerId,
  snoozedUntil,
  pending,
  run,
}: {
  offerId: number;
  /** A display date when snoozed, else null. */
  snoozedUntil: string | null;
  pending: boolean;
  run: (fn: () => Promise<ActionResult>, after?: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  if (snoozedUntil)
    return (
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => run(() => unsnoozeOfferAction(offerId))}
        title={`Snoozed until ${snoozedUntil}`}
      >
        <AlarmClockOff aria-hidden /> Unsnooze
      </Button>
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={pending} shortcut="Z" data-shortcut="z">
          <AlarmClock aria-hidden /> Snooze
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 space-y-2" aria-label="Snooze until">
        {SNOOZE_CHOICES.map((c) => (
          <Button
            key={c.days}
            variant="ghost"
            className="w-full justify-start"
            onClick={() =>
              run(
                () => snoozeOfferAction(offerId, { days: c.days }),
                () => setOpen(false),
              )
            }
          >
            {c.label}
          </Button>
        ))}
        <form
          className="flex gap-2 border-t pt-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (date)
              run(
                () => snoozeOfferAction(offerId, { date }),
                () => setOpen(false),
              );
          }}
        >
          <Input
            type="date"
            aria-label="Snooze until date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={!date}>
            Set
          </Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
