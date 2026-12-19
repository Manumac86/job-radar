"use client";

// Conversations with a human (conversations-and-reposts D1): one record, linked to this
// application and any other open ones at the same company. Stages do not move.
import { appTimeZone } from "@job-radar/core/time";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { logConversation, removeConversation } from "./actions";
import type { CardData } from "./board";

export const CONVERSATION_LABELS: Record<string, string> = {
  recruiter_call: "Recruiter call",
  hiring_manager: "Hiring-manager call",
  technical: "Technical conversation",
  other: "Other conversation",
};

export function Conversations({ card }: { card: CardData }) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: appTimeZone() }).format(new Date());
  const router = useRouter();
  const [pending, start] = useTransition();
  const [kind, setKind] = useState("recruiter_call");
  const [day, setDay] = useState(today);
  const [note, setNote] = useState("");
  const [also, setAlso] = useState<number[]>([]);
  const list = card.conversations ?? [];
  const linkable = card.linkable ?? [];
  const done = (r: { ok: boolean; message?: string; error?: string }) => {
    if (r.ok) toast.success(r.message ?? "Saved");
    else toast.error(r.error ?? "Not saved");
    router.refresh();
  };
  return (
    <section className="space-y-3" data-testid="conversations">
      <h3 className="text-sm font-semibold">Conversations</h3>
      {list.length ? (
        <ul className="space-y-2 text-sm" data-testid="conversation-list">
          {list.map((c) => (
            <li key={c.id} className="rounded-md border p-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span>
                  <span className="tabular-nums text-muted-foreground">{c.occurredOn}</span> ·{" "}
                  {CONVERSATION_LABELS[c.kind] ?? c.kind}
                  {c.personName ? ` with ${c.personName}` : ""}
                </span>
                <button
                  type="button"
                  className="text-xs text-muted-foreground underline"
                  disabled={pending}
                  onClick={() => start(async () => done(await removeConversation(c.id)))}
                >
                  Remove
                </button>
              </div>
              {c.applications.length > 1 ? (
                <p className="text-xs text-muted-foreground">
                  Also about:{" "}
                  {c.applications
                    .filter((a) => a.id !== card.id)
                    .map((a) => a.title)
                    .join(", ")}
                </p>
              ) : null}
              {c.note ? <p className="text-xs text-muted-foreground">{c.note}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No conversation with a human yet. Log a call here: it counts once, whatever the stage.
        </p>
      )}
      <form
        aria-label="Log a conversation"
        className="grid gap-2 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            done(
              await logConversation({
                occurredOn: day,
                kind: kind as "other",
                note: note || null,
                applicationIds: [card.id, ...also],
              }),
            );
            setNote("");
            setAlso([]);
          });
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor={`conv-kind-${card.id}`}>Kind</Label>
          <select
            id={`conv-kind-${card.id}`}
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="h-9 w-full min-w-0 truncate rounded-md border bg-background px-2 text-sm"
          >
            {Object.entries(CONVERSATION_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`conv-day-${card.id}`}>Date</Label>
          <Input
            id={`conv-day-${card.id}`}
            type="date"
            max={today}
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </div>
        {linkable.length ? (
          <fieldset className="sm:col-span-2">
            <legend className="text-sm">Also about these applications at {card.company}</legend>
            {linkable.map((a) => (
              <label key={a.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={also.includes(a.id)}
                  onChange={(e) =>
                    setAlso((x) => (e.target.checked ? [...x, a.id] : x.filter((y) => y !== a.id)))
                  }
                />
                {a.title}
              </label>
            ))}
          </fieldset>
        ) : null}
        <div className="grid gap-1 sm:col-span-2">
          <Label htmlFor={`conv-note-${card.id}`}>Note (optional)</Label>
          <Input
            id={`conv-note-${card.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" size="sm" disabled={pending}>
            Log conversation
          </Button>
        </div>
      </form>
    </section>
  );
}
