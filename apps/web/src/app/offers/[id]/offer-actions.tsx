"use client";

import { Check, Copy, ExternalLink, Send, Star, Undo2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  dismissOffer,
  unhideCompany,
  markApplied,
  restoreOffer,
  shortlistOffer,
  type ActionResult,
} from "./actions";
import { DismissDialog } from "./dismiss-dialog";
import { SnoozeControl } from "./snooze-control";
import { ApplyDialog, type CvOption, type DraftRef } from "./apply-dialog";
import type { ApplyReview } from "@/lib/apply-review";
import { copyText } from "@/lib/clipboard";
import { Kbd } from "@/components/kbd";

export type { CvOption };

export function OfferActions({
  offerId,
  companyName,
  sourceUrl,
  triage,
  hasApplication,
  drafts,
  cvOptions = [],
  recommendedCv = null,
  review = null,
  snoozedUntil = null,
}: {
  offerId: number;
  companyName: string;
  sourceUrl: string;
  triage: string;
  hasApplication: boolean;
  drafts: DraftRef[];
  /** Master CV first, then the variants; empty when the owner has no variants. */
  cvOptions?: CvOption[];
  recommendedCv?: string | null;
  /** The recruiter view for Mark as applied, when it applies (apply-with-context D2). */
  review?: ApplyReview | null;
  /** A display date when the offer is snoozed (redesign D5). */
  snoozedUntil?: string | null;
}) {
  const [pending, start] = useTransition();
  const [dismissOpen, setDismissOpen] = useState(false);
  const [appliedOpen, setAppliedOpen] = useState(false);

  const run = (fn: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast.success(r.message ?? "Done");
        after?.();
      } else toast.error(r.error);
    });

  const copy = async () => {
    const latest = drafts[0];
    if (!latest) return;
    await copyText(latest.message, `Draft v${latest.version} copied`);
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={copy} disabled={!drafts.length}>
        <Copy aria-hidden /> Copy draft
      </Button>
      {/* An offer from a hiring post pasted without any link has no page to open. */}
      {/^https?:\/\//i.test(sourceUrl) ? (
        <Button variant="outline" asChild>
          <a href={sourceUrl} target="_blank" rel="noreferrer noopener" data-shortcut="o">
            <ExternalLink aria-hidden /> Open offer page <Kbd className="ml-0.5">O</Kbd>
          </a>
        </Button>
      ) : null}
      {triage === "shortlisted" || triage === "dismissed" ? (
        <Button
          variant="outline"
          disabled={pending}
          shortcut={triage === "shortlisted" ? "S" : undefined}
          data-shortcut={triage === "shortlisted" ? "s" : undefined}
          onClick={() => run(() => restoreOffer(offerId))}
        >
          <Undo2 aria-hidden /> {triage === "dismissed" ? "Restore" : "Back to new"}
        </Button>
      ) : (
        <Button
          variant="outline"
          disabled={pending}
          shortcut="S"
          data-shortcut="s"
          onClick={() => run(() => shortlistOffer(offerId))}
        >
          <Star aria-hidden /> Shortlist
        </Button>
      )}
      {triage === "new" || triage === "shortlisted" ? (
        <SnoozeControl offerId={offerId} snoozedUntil={snoozedUntil} pending={pending} run={run} />
      ) : null}
      {triage !== "dismissed" ? (
        <Button
          variant="outline"
          disabled={pending}
          shortcut="D"
          data-shortcut="d"
          onClick={() => setDismissOpen(true)}
        >
          <X aria-hidden /> Dismiss
        </Button>
      ) : null}
      {hasApplication ? (
        <Button disabled>
          <Check aria-hidden /> Applied
        </Button>
      ) : (
        <Button
          disabled={pending}
          shortcut="A"
          data-shortcut="a"
          onClick={() => setAppliedOpen(true)}
        >
          <Send aria-hidden /> Mark as applied
        </Button>
      )}

      {dismissOpen ? (
        <DismissDialog
          open
          onOpenChange={setDismissOpen}
          companyName={companyName}
          canHideCompany={!hasApplication}
          pending={pending}
          onConfirm={(input) =>
            start(async () => {
              const r = await dismissOffer(offerId, input);
              if (!r.ok) return void toast.error(r.error);
              setDismissOpen(false);
              // Hiding the company lives inside Dismiss, with Undo (redesign D3).
              if (input.hideCompany)
                toast.success(r.message ?? "Dismissed", {
                  action: {
                    label: "Undo",
                    onClick: () => run(() => unhideCompany(offerId)),
                  },
                });
              else toast.success(r.message ?? "Dismissed");
            })
          }
        />
      ) : null}

      {appliedOpen ? (
        <ApplyDialog
          open
          onOpenChange={setAppliedOpen}
          drafts={drafts}
          cvOptions={cvOptions}
          recommendedCv={recommendedCv}
          review={review}
          pending={pending}
          onConfirm={(input) =>
            run(
              () => markApplied(offerId, input),
              () => setAppliedOpen(false),
            )
          }
        />
      ) : null}
    </div>
  );
}
