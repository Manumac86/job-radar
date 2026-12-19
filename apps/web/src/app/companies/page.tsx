import { homeCountryOf } from "@job-radar/core/eligibility";
import {
  kindCounts,
  listTargetCompanies,
  type TargetMarket,
  type TargetStatus,
} from "@job-radar/db";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { db } from "@/lib/db";
import {
  MARKET_KEYS,
  ROUTE_LABELS,
  STATUS_LABELS,
  TO_CONFIRM,
  marketLabel,
  ukNeedsSponsorship,
  yesNo,
} from "@/lib/company-labels";
import { readPreferences } from "@/lib/profile";
import { AddCompanies } from "./add-companies";

export const metadata: Metadata = { title: "Companies" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** The target companies, by market and status (target-companies "Markets"). */
export default async function CompaniesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const market = [...MARKET_KEYS, "none"].find((m) => m === sp["market"]) as
    TargetMarket | "none" | undefined;
  const status = Object.keys(STATUS_LABELS).find((s) => s === sp["status"]) as
    TargetStatus | undefined;
  const { prefs } = readPreferences();
  const home = prefs ? homeCountryOf(prefs.owner.base_location) : null;
  const { rows, byMarket, byStatus } = listTargetCompanies(db(), { market, status });
  // Who is known at each company, so gaps show (company-people-outreach "People at a company").
  const kinds = kindCounts(
    db(),
    rows.map((r) => r.id),
  );
  const total = Object.values(byMarket).reduce((t, n) => t + n, 0);
  const href = (m: string | undefined, s: string | undefined) => {
    const q = new URLSearchParams();
    if (m) q.set("market", m);
    if (s) q.set("status", s);
    const qs = q.toString();
    return qs ? `/companies?${qs}` : "/companies";
  };
  return (
    <>
      <PageHeader
        title="Companies"
        description={`${total} target compan${total === 1 ? "y" : "ies"}. Unchecked hiring facts say "${TO_CONFIRM}".`}
        actions={<AddCompanies markets={MARKET_KEYS.map((m) => [m, marketLabel(m, home)])} />}
      />
      <nav aria-label="Markets" className="mb-3 flex flex-wrap gap-2" data-testid="market-tabs">
        {/* "Not chosen" shows only while some companies have no market yet. */}
        {[undefined, ...MARKET_KEYS, ...(byMarket["none"] ? (["none"] as const) : [])].map((m) => (
          <Link
            key={m ?? "all"}
            href={href(m, status)}
            aria-current={market === m ? "page" : undefined}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              market === m
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:bg-accent",
            )}
          >
            {m ? marketLabel(m === "none" ? null : m, home) : "All"}{" "}
            <span className="tabular-nums">{m ? (byMarket[m] ?? 0) : total}</span>
          </Link>
        ))}
      </nav>
      <nav aria-label="Status" className="mb-4 flex flex-wrap gap-3 text-sm">
        {[undefined, ...Object.keys(STATUS_LABELS)].map((s) => (
          <Link
            key={s ?? "any"}
            href={href(market, s)}
            aria-current={status === s ? "page" : undefined}
            className={cn(
              "underline-offset-4",
              status === s
                ? "font-medium text-foreground underline"
                : "text-muted-foreground hover:underline",
            )}
          >
            {s ? STATUS_LABELS[s] : "Any status"} {s ? `(${byStatus[s] ?? 0})` : ""}
          </Link>
        ))}
      </nav>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="companies-table">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Company</th>
                <th className="py-2 pr-3 font-medium">Market</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Fit</th>
                <th className="py-2 pr-3 font-medium">People</th>
                <th className="py-2 pr-3 font-medium">Hires via</th>
                <th className="py-2 pr-3 font-medium">Remote from {home ?? "home"}</th>
                <th className="py-2 pr-3 font-medium">Sponsorship</th>
                <th className="py-2 text-right font-medium">Open roles</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t" data-testid="company-row">
                  <td className="py-2 pr-3">
                    <Link href={`/companies/${c.id}`} className="font-medium hover:underline">
                      {c.name}
                    </Link>
                    {ukNeedsSponsorship(c) ? (
                      <Badge variant="outline" className="ml-2 text-bad">
                        UK needs sponsorship
                      </Badge>
                    ) : null}
                  </td>
                  <td className="py-2 pr-3">{marketLabel(c.market, home)}</td>
                  <td className="py-2 pr-3">{STATUS_LABELS[c.targetStatus ?? ""]}</td>
                  <td className="py-2 pr-3 tabular-nums">{c.fit ? `${c.fit}/5` : "—"}</td>
                  <td
                    className="whitespace-nowrap py-2 pr-3 tabular-nums"
                    data-testid="kind-counts"
                  >
                    {(() => {
                      const k = kinds.get(c.id) ?? { decision_maker: 0, recruiter: 0, peer: 0 };
                      return `${k.decision_maker} DM · ${k.recruiter} R · ${k.peer} peers`;
                    })()}
                  </td>
                  <td className="py-2 pr-3">
                    {c.hiringRoute ? ROUTE_LABELS[c.hiringRoute] : TO_CONFIRM}
                  </td>
                  <td className="py-2 pr-3">{yesNo(c.remoteFromHome)}</td>
                  <td className="py-2 pr-3">{yesNo(c.sponsorship)}</td>
                  <td className="py-2 text-right tabular-nums">
                    {c.openOffers ? (
                      c.openOffers
                    ) : (
                      <span className="text-muted-foreground">No open roles</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="max-w-prose text-sm text-muted-foreground" data-testid="companies-empty">
          No target companies here yet. Add one, or paste a list: each becomes a target you are
          researching, whether or not it has an open role.
        </p>
      )}
    </>
  );
}
