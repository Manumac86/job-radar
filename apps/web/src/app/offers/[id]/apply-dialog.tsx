"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { applyFormProblem, type ApplyReview } from "@/lib/apply-review";
import type { ApplyReason, ContactType } from "@job-radar/db/schema";
import { CONTACT_CHOICES, ChoiceGroup, REASON_CHOICES } from "@/components/apply-choices";

export interface DraftRef {
  id: number;
  version: number;
  message: string;
  /** CV variant the draft was written for, if any. */
  cvVariant?: string | null;
}

export interface CvOption {
  id: string;
  name: string;
}

export interface ApplyInput {
  draftId: number | null;
  cv: string | null;
  contact: ContactType;
  reason: ApplyReason | null;
  reviewShown: boolean;
}

const NONE = "none";

/** The recruiter's view of a low-fit or ineligible offer (apply-with-context D2). */
function RecruiterView({ review }: { review: ApplyReview }) {
  return (
    <section
      aria-label="What a recruiter will see"
      data-testid="apply-review"
      className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm"
    >
      <p className="font-medium">What a recruiter will see</p>
      <p>
        Score {review.score}
        {review.score < review.threshold ? `, below your review level of ${review.threshold}` : ""}
      </p>
      {review.eligibility ? (
        <p>
          <span className="font-medium">{review.eligibility.label}</span>
          {review.capNote ? `: ${review.capNote}` : ""}
          {review.eligibility.quote ? (
            <span className="block text-muted-foreground">“{review.eligibility.quote}”</span>
          ) : null}
        </p>
      ) : null}
      {review.misses.length ? (
        <ul className="list-disc space-y-0.5 pl-5" aria-label="What a recruiter will miss">
          {review.misses.map((m, n) => (
            <li key={n}>
              {m.requirement}{" "}
              <span className="text-muted-foreground">
                ({m.status === "missing" ? "missing" : "partly met"})
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function ApplyDialog({
  open,
  onOpenChange,
  drafts,
  cvOptions,
  recommendedCv,
  review,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  drafts: DraftRef[];
  /** Master CV first, then the variants; one entry or none when the owner has no variants. */
  cvOptions: CvOption[];
  recommendedCv: string | null;
  review: ApplyReview | null;
  pending: boolean;
  onConfirm: (input: ApplyInput) => void;
}) {
  const variantsExist = cvOptions.length > 1;
  const [draftChoice, setDraftChoice] = useState(drafts[0] ? String(drafts[0].id) : NONE);
  // Pre-select the CV sent: the chosen draft's variant, else the recommendation; else nothing.
  const suggestedCv = (choice: string): string | null => {
    const fromDraft = drafts.find((d) => String(d.id) === choice)?.cvVariant;
    const ids = cvOptions.map((o) => o.id);
    if (fromDraft && ids.includes(fromDraft)) return fromDraft;
    if (recommendedCv && ids.includes(recommendedCv)) return recommendedCv;
    return null;
  };
  const [cvChoice, setCvChoice] = useState<string | null>(() => suggestedCv(draftChoice));
  const [contact, setContact] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const problem = applyFormProblem({
    variantsExist,
    cv: cvChoice,
    contact,
    reviewShown: Boolean(review),
    reason,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Mark as applied</DialogTitle>
          <DialogDescription>
            Use this after you sent the application yourself on the site. Job Radar never submits
            anything.
          </DialogDescription>
        </DialogHeader>
        {review ? <RecruiterView review={review} /> : null}
        <div className="space-y-1.5">
          <Label htmlFor="apply-draft">Draft version you sent</Label>
          <Select
            value={draftChoice}
            onValueChange={(v) => {
              setDraftChoice(v);
              setCvChoice(suggestedCv(v));
            }}
          >
            <SelectTrigger id="apply-draft" aria-label="Draft version you sent">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {drafts.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  Draft v{d.version}
                </SelectItem>
              ))}
              <SelectItem value={NONE}>No draft / wrote my own</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {variantsExist ? (
          <div className="space-y-1.5">
            <Label htmlFor="apply-cv">CV you sent</Label>
            <Select value={cvChoice ?? undefined} onValueChange={setCvChoice}>
              <SelectTrigger id="apply-cv" aria-label="CV you sent">
                <SelectValue placeholder="Choose the CV" />
              </SelectTrigger>
              <SelectContent>
                {cvOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name}
                    {o.id === recommendedCv ? " (recommended)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
        <ChoiceGroup
          legend="Contact"
          name="apply-contact"
          choices={CONTACT_CHOICES}
          value={contact}
          onChange={setContact}
        />
        {review ? (
          <ChoiceGroup
            legend="Why apply anyway?"
            name="apply-reason"
            choices={REASON_CHOICES}
            value={reason}
            onChange={setReason}
          />
        ) : null}
        <DialogFooter className="items-center gap-2">
          {problem ? (
            <p className="mr-auto text-xs text-muted-foreground" data-testid="apply-problem">
              {problem}
            </p>
          ) : null}
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={pending || Boolean(problem)}
            onClick={() =>
              onConfirm({
                draftId: draftChoice === NONE ? null : Number(draftChoice),
                cv: variantsExist ? cvChoice : null,
                contact: contact as ContactType,
                reason: review ? (reason as ApplyReason | null) : null,
                reviewShown: Boolean(review),
              })
            }
          >
            Confirm applied
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
