"use client";

import { ListChecks } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { checkCvDocument } from "./cv-variants-actions";

const FIELD_LABELS: Record<string, string> = {
  title: "Job title",
  dates: "Dates",
  stack: "Stack",
  language: "Language level",
};

export interface CvCheckView {
  checkedAt: string;
  outOfDate: boolean;
  result: {
    bullets: { text: string; question: string | null }[];
    contradictions: {
      field: string;
      quote: string;
      otherQuote: string;
      source: string;
      note: string;
    }[];
    storyBankEmpty: boolean;
    skipped: "budget" | null;
  };
}

/**
 * "Check" on a CV (cv-checks): bullets with no measurable result, with a question for each, and
 * contradictions with the master CV and the stories. It only lists findings; it never edits.
 */
export function CvCheckPanel({
  documentId,
  name,
  check,
}: {
  documentId: string;
  /** "the master CV" or the variant's name, for the button's accessible name. */
  name: string;
  check: CvCheckView | null;
}) {
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const r = await checkCvDocument(documentId);
      if (r.ok) toast.success(r.message ?? "CV checked");
      else toast.error(r.error);
    });
  const r = check?.result;
  const isMaster = documentId === "master";
  return (
    <section
      className="space-y-3 rounded-md border bg-muted/30 p-3"
      data-testid={`cv-check-${documentId}`}
      aria-label={`Check of ${name}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={pending}
          onClick={run}
          aria-label={`${check ? "Check again" : "Check"} ${name}`}
        >
          <ListChecks aria-hidden /> {pending ? "Checking…" : check ? "Check again" : "Check"}
        </Button>
        {check ? (
          <span className="text-xs text-muted-foreground">Checked {check.checkedAt}</span>
        ) : (
          <span className="text-xs text-muted-foreground">
            Lists bullets with no measurable result and contradictions in titles, dates, stack and
            language level. One model call; nothing in the CV is changed.
          </span>
        )}
        {check?.outOfDate ? <Badge variant="secondary">Out of date: check again</Badge> : null}
      </div>
      {r ? (
        <>
          {r.skipped === "budget" ? (
            <p className="text-xs text-muted-foreground" data-testid="cv-check-budget">
              The daily model budget is used up: the questions and the consistency check need budget
              tomorrow. The list below needs no model.
            </p>
          ) : null}
          <div>
            <h4 className="text-sm font-medium">No measurable result ({r.bullets.length})</h4>
            {r.bullets.length ? (
              <ul className="mt-1 space-y-2 text-sm">
                {r.bullets.map((b, i) => (
                  <li key={i}>
                    <p>“{b.text}”</p>
                    {b.question ? (
                      <p className="text-xs text-muted-foreground">Ask: {b.question}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                No bullet without a result was found. Job Radar reads the bullets under each role in
                the Experience section.
              </p>
            )}
          </div>
          {r.skipped ? null : (
            <div>
              <h4 className="text-sm font-medium">Contradictions ({r.contradictions.length})</h4>
              {r.contradictions.length ? (
                <ul className="mt-1 space-y-2 text-sm">
                  {r.contradictions.map((c, i) => (
                    <li key={i} className="space-y-0.5">
                      <p className="text-xs font-medium text-muted-foreground">
                        {FIELD_LABELS[c.field] ?? c.field} · {c.source}
                      </p>
                      <p>
                        This CV: <q>{c.quote}</q>
                      </p>
                      <p>
                        {c.source}: <q>{c.otherQuote}</q>
                      </p>
                      {c.note ? <p className="text-xs text-muted-foreground">{c.note}</p> : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No contradictions in titles, dates, stack or language level.
                </p>
              )}
              {r.storyBankEmpty ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {isMaster
                    ? "Your story bank is empty, so there was nothing to compare the master CV with."
                    : "Your story bank is empty, so this CV was compared with the master CV only."}
                </p>
              ) : null}
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
