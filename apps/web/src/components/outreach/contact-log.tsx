"use client";

// The contact log (company-people-outreach D3): contacts the owner made or received, logged by
// hand. Job Radar never sends, connects or messages.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { logContact, removeContact } from "@/app/companies/outreach-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const CHANNEL_LABELS: Record<string, string> = {
  linkedin: "LinkedIn",
  email: "Email",
  phone: "Phone",
  event: "Event",
  other: "Other",
};
export const CONTACT_KIND_LABELS: Record<string, string> = {
  first_message: "First message",
  follow_up: "Follow-up",
  reply: "Reply received",
};

export interface ContactView {
  id: number;
  occurredOn: string;
  channel: string;
  kind: string;
  note: string | null;
  personName: string;
  companyId: number | null;
  companyName: string | null;
  offerId: number | null;
  offerTitle: string | null;
}

export function ContactLog({
  entries,
  people,
  offerId = null,
  today,
  showPerson = true,
}: {
  entries: ContactView[];
  /** Who can be picked; empty hides the form. */
  people: { id: number; name: string }[];
  offerId?: number | null;
  today: string;
  showPerson?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [form, setForm] = useState({
    personId: 0,
    occurredOn: today,
    channel: "linkedin",
    kind: "first_message",
    note: "",
  });
  // The picked person, or the first one: people added after the page loaded count too.
  const personId = people.some((p) => p.id === form.personId)
    ? form.personId
    : (people[0]?.id ?? 0);
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(r.message ?? "Saved");
      else toast.error(r.error ?? "Not saved");
      router.refresh();
    });
  return (
    <div className="space-y-3" data-testid="contact-log">
      {people.length ? (
        <form
          aria-label="Log a contact"
          className="grid gap-2 rounded-md border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
          onSubmit={(e) => {
            e.preventDefault();
            run(() =>
              logContact({
                personId,
                offerId,
                occurredOn: form.occurredOn,
                channel: form.channel as "linkedin",
                kind: form.kind as "reply",
                note: form.note || null,
              }),
            );
            setForm((f) => ({ ...f, note: "" }));
          }}
        >
          <div className="grid min-w-0 gap-1">
            <Label htmlFor="contact-person">Person</Label>
            <select
              id="contact-person"
              value={personId}
              onChange={(e) => setForm((f) => ({ ...f, personId: Number(e.target.value) }))}
              className="h-9 w-full min-w-0 truncate rounded-md border bg-background px-2 text-sm"
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid min-w-0 gap-1">
            <Label htmlFor="contact-day">Date</Label>
            <Input
              id="contact-day"
              type="date"
              value={form.occurredOn}
              max={today}
              onChange={(e) => setForm((f) => ({ ...f, occurredOn: e.target.value }))}
            />
          </div>
          <div className="grid min-w-0 gap-1">
            <Label htmlFor="contact-channel">Channel</Label>
            <select
              id="contact-channel"
              value={form.channel}
              onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value }))}
              className="h-9 w-full min-w-0 truncate rounded-md border bg-background px-2 text-sm"
            >
              {Object.entries(CHANNEL_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="grid min-w-0 gap-1">
            <Label htmlFor="contact-kind">What happened</Label>
            <select
              id="contact-kind"
              value={form.kind}
              onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value }))}
              className="h-9 w-full min-w-0 truncate rounded-md border bg-background px-2 text-sm"
            >
              {Object.entries(CONTACT_KIND_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1 sm:col-span-2">
            <Label htmlFor="contact-note">Note (optional)</Label>
            <Input
              id="contact-note"
              value={form.note}
              onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" size="sm" disabled={pending || !personId}>
              Log contact
            </Button>
          </div>
        </form>
      ) : null}
      {entries.length ? (
        <ol className="space-y-1 text-sm" data-testid="contact-entries">
          {entries.map((e) => (
            <li key={e.id} className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-xs tabular-nums text-muted-foreground">{e.occurredOn}</span>
              <span>
                {CONTACT_KIND_LABELS[e.kind] ?? e.kind}
                {showPerson ? ` · ${e.personName}` : ""}
                {` · ${CHANNEL_LABELS[e.channel] ?? e.channel}`}
                {e.offerTitle && !offerId ? ` · ${e.offerTitle}` : ""}
              </span>
              {e.note ? <span className="text-muted-foreground">— {e.note}</span> : null}
              <button
                type="button"
                className="text-xs text-muted-foreground underline"
                disabled={pending}
                onClick={() => run(() => removeContact(e.id, e.companyId, e.offerId))}
              >
                Remove
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">No contact logged yet.</p>
      )}
    </div>
  );
}
