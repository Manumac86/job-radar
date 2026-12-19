"use client";

// Outreach drafts (company-people-outreach D5–D7): drafts only, with [NAME] filled in locally
// when copied. Job Radar never sends, connects or messages.
import {
  CONNECTION_NOTE_CHARS,
  OUTREACH_AUDIENCE_LABELS,
  fillName,
  type OutreachAudienceKind,
} from "@job-radar/core/outreach";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { requestOutreachDraft } from "@/app/companies/outreach-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { copyText } from "@/lib/clipboard";

export interface OutreachDraftView {
  id: number;
  audience: string;
  version: number;
  connectionNote: string;
  message: string;
  verify: string[];
  shortened: boolean;
}

export function OutreachDrafts({
  companyId,
  offerId = null,
  drafts,
  people,
}: {
  companyId: number;
  offerId?: number | null;
  drafts: OutreachDraftView[];
  people: { id: number; name: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [audience, setAudience] = useState<OutreachAudienceKind>(
    offerId ? "referral" : "decision_maker",
  );
  const [busy, setBusy] = useState<string | null>(null);
  const generate = (a: OutreachAudienceKind, instruction: string | null) => {
    setBusy(a);
    start(async () => {
      const r = await requestOutreachDraft({ companyId, offerId, audience: a, instruction });
      setBusy(null);
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
      router.refresh();
    });
  };
  return (
    <div className="space-y-4" data-testid="outreach-drafts">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid min-w-0 gap-1">
          <Label htmlFor={`outreach-audience-${offerId ?? "company"}`}>Draft a message for</Label>
          <select
            id={`outreach-audience-${offerId ?? "company"}`}
            value={audience}
            onChange={(e) => setAudience(e.target.value as OutreachAudienceKind)}
            className="h-9 max-w-full truncate rounded-md border bg-background px-2 text-sm"
          >
            {Object.entries(OUTREACH_AUDIENCE_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <Button size="sm" disabled={pending} onClick={() => generate(audience, null)}>
          {busy === audience ? "Drafting…" : "Draft"}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        No name or contact detail goes to the model: the draft says [NAME], filled in when you copy
        it for someone. Job Radar never sends anything.
      </p>
      {drafts.map((d) => (
        <DraftCard
          key={d.id}
          draft={d}
          people={people}
          pending={pending}
          onRegenerate={(instruction) =>
            generate(d.audience as OutreachAudienceKind, instruction || null)
          }
        />
      ))}
    </div>
  );
}

function DraftCard({
  draft,
  people,
  pending,
  onRegenerate,
}: {
  draft: OutreachDraftView;
  people: { id: number; name: string }[];
  pending: boolean;
  onRegenerate: (instruction: string) => void;
}) {
  const [picked, setPersonId] = useState(0);
  // The picked person, or the first one: people added after the page loaded count too.
  const personId = people.some((p) => p.id === picked) ? picked : (people[0]?.id ?? 0);
  const [instruction, setInstruction] = useState("");
  const person = people.find((p) => p.id === personId);
  const fill = (text: string) => (person ? fillName(text, person.name) : text);
  const label = OUTREACH_AUDIENCE_LABELS[draft.audience as OutreachAudienceKind] ?? draft.audience;
  return (
    <article className="space-y-2 rounded-md border p-3" data-testid="outreach-draft">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">
          {label} <span className="font-normal text-muted-foreground">· v{draft.version}</span>
        </h3>
        {draft.shortened ? <span className="text-xs text-warn">Shortened to fit</span> : null}
      </header>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">
          Connection note ({draft.connectionNote.length}/{CONNECTION_NOTE_CHARS})
        </p>
        <p className="whitespace-pre-wrap text-sm" data-testid="outreach-note">
          {draft.connectionNote}
        </p>
      </div>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">Message</p>
        <p className="whitespace-pre-wrap text-sm" data-testid="outreach-message">
          {draft.message}
        </p>
      </div>
      {draft.verify.length ? (
        <div className="text-sm">
          <p className="font-medium">Verify before sending</p>
          <ul className="list-disc pl-5">
            {draft.verify.map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="flex flex-wrap items-end gap-2">
        {people.length ? (
          <div className="grid min-w-0 gap-1">
            <Label htmlFor={`copy-for-${draft.id}`}>Copy for</Label>
            <select
              id={`copy-for-${draft.id}`}
              value={personId}
              onChange={(e) => setPersonId(Number(e.target.value))}
              className="h-9 max-w-full truncate rounded-md border bg-background px-2 text-sm"
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          onClick={() => void copyText(fill(draft.connectionNote), "Connection note copied")}
        >
          Copy note
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => void copyText(fill(draft.message), "Message copied")}
        >
          Copy message
        </Button>
      </div>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          onRegenerate(instruction);
          setInstruction("");
        }}
      >
        <div className="grid min-w-48 flex-1 gap-1">
          <Label htmlFor={`instruction-${draft.id}`}>Change it</Label>
          <Input
            id={`instruction-${draft.id}`}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="e.g. warmer, mention the RAG work"
          />
        </div>
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          Regenerate
        </Button>
      </form>
    </article>
  );
}
