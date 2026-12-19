import { Button } from "@/components/ui/button";
import { ScoreBadge } from "@/components/score-badge";
import { TriageKeys } from "@/components/triage-keys";
import { cn } from "cn";
import Link from "next/link";
import { DecisionCard } from "./[id]/decision-card";
import { offerHref } from "./back-link";
import { KeepSelectedInView } from "./keep-selected-in-view";

export interface TriageRow {
  id: number;
  title: string;
  companyName: string;
  score: number | null;
  scoreClass: "strong" | "possible" | "weak" | null;
  scoreStatus: string;
}

/**
 * The triage view (redesign D4): the filtered offers on one side, the selected offer's decision
 * card on the other, and keys that act on it. The selection lives in the URL (sel, and i for
 * its place), so after an action takes the offer out of the list the offer now at that place is
 * selected. The list is one page of offers; J and K cross to the next or previous page.
 */
export function TriageView({
  rows,
  listQuery,
  total,
  page,
  pageSize,
  sel,
  index,
}: {
  rows: TriageRow[];
  listQuery: string;
  total: number;
  page: number;
  pageSize: number;
  sel: number | null;
  index: number;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  /** Another page of the list, with the offer at place n of that page selected. */
  const pageHref = (p: number, n: number) => {
    const q = new URLSearchParams(listQuery);
    q.set("view", "triage");
    q.set("page", String(p));
    q.set("i", String(n));
    return `/offers?${q.toString()}`;
  };
  const at = sel !== null ? rows.findIndex((r) => r.id === sel) : -1;
  const i = at >= 0 ? at : Math.min(Math.max(index, 0), rows.length - 1);
  const current = rows[i];
  const selHref = (r: TriageRow, n: number) => {
    const q = new URLSearchParams(listQuery);
    q.set("view", "triage");
    q.set("sel", String(r.id));
    q.set("i", String(n));
    return `/offers?${q.toString()}`;
  };
  if (!current)
    return <p className="text-sm text-muted-foreground">No offers match these filters.</p>;
  const prev = rows[i - 1];
  const next = rows[i + 1];
  const prevHref = prev ? selHref(prev, i - 1) : page > 1 ? pageHref(page - 1, pageSize - 1) : null;
  const nextHref = next ? selHref(next, i + 1) : page < pages ? pageHref(page + 1, 0) : null;
  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]"
      data-testid="triage-view"
    >
      <div className="min-w-0">
        <ol className="divide-y rounded-xl border" aria-label="Offers to triage">
          {rows.map((r, n) => (
            <li key={r.id}>
              <Link
                href={selHref(r, n)}
                scroll={false}
                aria-current={r.id === current.id ? "true" : undefined}
                data-testid="triage-row"
                className={cn(
                  "flex min-w-0 items-center gap-3 px-3 py-2.5 hover:bg-accent",
                  r.id === current.id && "bg-accent",
                )}
              >
                <ScoreBadge score={r.score} scoreClass={r.scoreClass} status={r.scoreStatus} />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.title}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {r.companyName}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
        {pages > 1 ? (
          <nav
            aria-label="Pages"
            className="mt-2 flex items-center justify-between text-sm text-muted-foreground"
          >
            <span>
              Page {page} of {pages}
            </span>
            <span className="flex gap-2">
              <Button variant="outline" size="sm" asChild disabled={page <= 1}>
                <Link href={pageHref(Math.max(1, page - 1), 0)} scroll={false}>
                  Previous
                </Link>
              </Button>
              <Button variant="outline" size="sm" asChild disabled={page >= pages}>
                <Link href={pageHref(Math.min(pages, page + 1), 0)} scroll={false}>
                  Next
                </Link>
              </Button>
            </span>
          </nav>
        ) : null}
      </div>
      {/* The card stays in view beside a list taller than the window (A-0074); a card taller than
          the window scrolls inside its column, so the end of the list never pushes it up. */}
      <div
        data-testid="triage-card-column"
        className="min-w-0 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto"
      >
        <KeepSelectedInView selectedId={current.id} />
        <DecisionCard
          offerId={current.id}
          headingLevel={2}
          detailHref={offerHref(current.id, listQuery)}
        />
        <TriageKeys
          prevHref={prevHref}
          nextHref={nextHref}
          openHref={offerHref(current.id, listQuery)}
        />
      </div>
    </div>
  );
}
