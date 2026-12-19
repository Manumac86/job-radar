import { listOffers, listSources, listStages } from "@job-radar/db";
import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { db } from "@/lib/db";
import { parseOfferFilters, type SearchParams } from "@/lib/offer-filters";
import { ImportOfferDialog } from "./import-dialog";
import { RescoreBanner } from "@/components/rescore-banner";
import { rescoreBanner } from "@/lib/learning";
import { OffersFilters } from "./offers-filters";
import { offerStatus, pipelineLabel } from "@/lib/offer-status";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { OffersTable, type OfferRow } from "./offers-table";
import { TriageView } from "./triage-view";
import { Button } from "@/components/ui/button";
import { listQueryOf } from "@/lib/triage-nav";
import { OFFERS_PAGE_SIZE_COOKIE, offersPageSize } from "@/lib/offers-page-size";

export const metadata: Metadata = { title: "Offers" };

/** "(1 applied hidden)", "(2 not eligible hidden)" or both, after the count. */
function hiddenNote(applied: number, ineligible: number): string {
  const parts = [
    applied ? `${applied} applied` : "",
    ineligible ? `${ineligible} not eligible` : "",
  ].filter(Boolean);
  return parts.length ? ` (${parts.join(", ")} hidden)` : "";
}

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  // Both views show one page of 10, 25 or 50 offers, as chosen under the table on this device
  // (A-0074); J and K in the triage view cross to the next page.
  const pageSize = offersPageSize((await cookies()).get(OFFERS_PAGE_SIZE_COOKIE)?.value);
  const filters = parseOfferFilters(sp, pageSize);
  const { rows, total, appliedHidden, ineligibleHidden, snoozedHidden } = listOffers(db(), filters);
  const showingSnoozed = filters.snoozed === "only";
  const triage = sp["view"] === "triage";
  // A page past the end (the last offer of the last page was just dismissed, snoozed or moved):
  // go to the last page that has offers, with its last offer selected in the triage view.
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total > 0 && filters.page > pages) {
    const q = new URLSearchParams(listQueryOf(sp));
    q.set("page", String(pages));
    if (triage) {
      q.set("view", "triage");
      q.set("i", String((total - 1) % pageSize));
    }
    redirect(`/offers?${q.toString()}`);
  }
  // Filters set in the URL, without the view's own keys, paging and sorting.
  const activeFilters = Object.keys(sp).filter(
    (k) => !["view", "sel", "i", "page", "sort", "dir", "list"].includes(k),
  ).length;
  const withParam = (key: string, value: string | null) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp))
      for (const x of Array.isArray(v) ? v : v ? [v] : []) next.append(k, x);
    next.delete("page");
    if (value === null) next.delete(key);
    else next.set(key, value);
    const q = next.toString();
    return q ? `/offers?${q}` : "/offers";
  };
  const sources = listSources(db()).map((s) => ({ id: s.id, name: s.name }));
  const stageLabels = Object.fromEntries(listStages(db()).map((s) => [s.key, s.label]));
  const data: OfferRow[] = rows.map((o) => ({
    id: o.id,
    title: o.title,
    companyName: o.companyName,
    score: o.score,
    scoreClass: o.scoreClass,
    scoreStatus: o.scoreStatus,
    rateUnknown: o.rateUnknown,
    compMin: o.compMin,
    compMax: o.compMax,
    compCurrency: o.compCurrency,
    compPeriod: o.compPeriod,
    sourceId: o.sourceId,
    postedAt: (o.postedAt ?? o.firstSeenAt).toISOString(),
    engagementType: o.engagementType,
    remotePolicy: o.remotePolicy,
    triage: o.triage,
    eligibility: o.eligibility,
    status: offerStatus(o.triage, o.applicationStage),
    pipeline: pipelineLabel(o.applicationStage, stageLabels),
  }));
  const rescore = rescoreBanner();
  return (
    <>
      <PageHeader
        title="Offers"
        description={`${total} offer${total === 1 ? "" : "s"} match these filters${hiddenNote(appliedHidden, ineligibleHidden)}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" asChild>
              <Link href={triage ? withParam("view", null) : withParam("view", "triage")}>
                {triage ? "Table view" : "Triage view"}
              </Link>
            </Button>
            <ImportOfferDialog />
          </div>
        }
      />
      {rescore.suggested ? (
        <div className="mb-4">
          <RescoreBanner openOffers={rescore.openOffers} />
        </div>
      ) : null}
      {snoozedHidden || showingSnoozed ? (
        <p className="mb-3 text-sm text-muted-foreground" data-testid="snoozed-note">
          {showingSnoozed ? (
            <>
              Showing snoozed offers.{" "}
              <Link href={withParam("snoozed", null)} className="text-foreground underline">
                Back to the offers to review
              </Link>
            </>
          ) : (
            <Link href={withParam("snoozed", "1")} className="text-foreground underline">
              {snoozedHidden} snoozed
            </Link>
          )}
        </p>
      ) : null}
      {/* The filters fold behind one line with their count (redesign 5.1). */}
      <details className="mb-4" open={activeFilters > 0} data-testid="filters">
        <summary className="cursor-pointer text-sm font-medium">
          Filters{activeFilters ? ` (${activeFilters})` : ""}
        </summary>
        <div className="mt-3">
          <OffersFilters sources={sources} />
        </div>
      </details>
      {triage ? (
        <TriageView
          rows={rows.map((o) => ({
            id: o.id,
            title: o.title,
            companyName: o.companyName,
            score: o.score,
            scoreClass: o.scoreClass,
            scoreStatus: o.scoreStatus,
          }))}
          listQuery={listQueryOf(sp)}
          total={total}
          page={filters.page}
          pageSize={pageSize}
          sel={Number(sp["sel"]) || null}
          index={Number(sp["i"]) || 0}
        />
      ) : (
        <OffersTable data={data} total={total} page={filters.page} pageSize={pageSize} />
      )}
    </>
  );
}
