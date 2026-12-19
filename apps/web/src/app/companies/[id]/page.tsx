import { homeCountryOf } from "@job-radar/core/eligibility";
import {
  companyChoices,
  companyHistory,
  companyOffers,
  companyPeople,
  getCompany,
  latestOutreachDrafts,
  listContacts,
  getSource,
} from "@job-radar/db";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EligibilityBadge } from "@/components/eligibility-badge";
import { ScoreBadge } from "@/components/score-badge";
import { db } from "@/lib/db";
import { MARKET_KEYS, STATUS_LABELS, marketLabel, ukNeedsSponsorship } from "@/lib/company-labels";
import { formatDate, TRIAGE_LABELS } from "@/lib/format";
import { readPreferences } from "@/lib/profile";
import { ATS_LABELS } from "@/lib/company-labels";
import { BoardStatus } from "./board-status";
import { CompanyForm } from "./company-form";
import { PeoplePaste } from "./people-paste";
import { ContactLog } from "@/components/outreach/contact-log";
import { OutreachDrafts } from "@/components/outreach/outreach-drafts";
import { PERSON_KIND_LABELS } from "@job-radar/core/outreach";
import { appTimeZone, dayIn } from "@job-radar/core";

const BOARD_KINDS: string[] = ["greenhouse", "lever", "ashby", "workable"];
import { MergeControl } from "./merge-control";

export const metadata: Metadata = { title: "Company" };

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const d = db();
  const c = getCompany(d, id);
  if (!c) notFound();
  const { prefs } = readPreferences();
  const home = prefs ? homeCountryOf(prefs.owner.base_location) : null;
  const offers = companyOffers(d, id);
  const history = companyHistory(d, id);
  const people = companyPeople(d, id);
  const today = dayIn(new Date(), appTimeZone());
  const contacts = listContacts(d, { companyId: id });
  const outreach = latestOutreachDrafts(d, id);
  const byKind = (["decision_maker", "recruiter", "peer", "other", null] as const).map(
    (k) => [k, people.filter((p) => p.kind === k)] as const,
  );
  return (
    <div className="space-y-6">
      <Link
        href="/companies"
        className="-mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden /> Companies
      </Link>
      <header className="border-b pb-4">
        <h1 className="font-display text-3xl">{c.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground" data-testid="company-summary">
          {c.targetStatus
            ? `${STATUS_LABELS[c.targetStatus]} · ${marketLabel(c.market, home)}`
            : "Not a target"}
          {c.fit ? ` · fit ${c.fit}/5` : ""}
        </p>
        {ukNeedsSponsorship(c) ? (
          <p className="mt-2 text-sm text-bad">
            The UK market needs sponsorship, and this company says it gives none.
          </p>
        ) : null}
      </header>
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <CompanyForm
            id={c.id}
            homeCountry={home ?? "home"}
            markets={MARKET_KEYS.map((m) => [m, marketLabel(m, home)])}
            initial={{
              website: c.website,
              careersUrl: c.careersUrl,
              ats: c.ats,
              atsSlug: c.atsSlug,
              pollBoard: c.pollBoard,
              hqCountry: c.hqCountry,
              hqCity: c.hqCity,
              sector: c.sector,
              size: c.size,
              workMode: c.workMode,
              fit: c.fit,
              fitReason: c.fitReason,
              hiringRoute: c.hiringRoute,
              remoteFromHome: c.remoteFromHome,
              sponsorship: c.sponsorship,
              relocation: c.relocation,
              hiringEvidence: c.hiringEvidence as Record<string, string>,
              note: c.note,
              market: c.market,
              targetStatus: c.targetStatus,
            }}
          />
          <section aria-labelledby="company-outreach" className="mt-8 space-y-2">
            <h2 id="company-outreach" className="text-sm font-semibold">
              Outreach
            </h2>
            <OutreachDrafts
              companyId={c.id}
              drafts={outreach}
              people={people.map((p) => ({ id: p.id, name: p.name }))}
            />
          </section>
          <section aria-labelledby="company-contacts" className="mt-8 space-y-2">
            <h2 id="company-contacts" className="text-sm font-semibold">
              Contact log
            </h2>
            <ContactLog
              entries={contacts}
              people={people.map((p) => ({ id: p.id, name: p.name }))}
              today={today}
            />
          </section>
        </div>
        <aside className="min-w-0 space-y-6">
          <BoardStatus
            id={c.id}
            board={
              c.atsSlug && BOARD_KINDS.includes(c.ats ?? "")
                ? `${ATS_LABELS[c.ats ?? ""] ?? c.ats} · ${c.atsSlug}`
                : null
            }
            polling={c.pollBoard}
            sourceOn={Boolean(c.ats && getSource(d, c.ats)?.enabled)}
            readAt={c.boardReadAt?.toISOString() ?? null}
            openRoles={c.boardOpenRoles}
            error={c.boardError}
          />
          <section aria-labelledby="company-offers" className="space-y-2">
            <h2 id="company-offers" className="text-sm font-semibold">
              Offers ({offers.length})
            </h2>
            {offers.length ? (
              <ul className="space-y-2 text-sm" data-testid="company-offers">
                {offers.map((o) => (
                  <li key={o.id} className="flex items-center gap-2">
                    <ScoreBadge score={o.score} scoreClass={o.scoreClass} />
                    <span className="min-w-0">
                      <Link href={`/offers/${o.id}`} className="hover:underline">
                        {o.title}
                      </Link>
                      <span className="block text-xs text-muted-foreground">
                        {TRIAGE_LABELS[o.triage]}{" "}
                        {o.eligibility ? <EligibilityBadge status={o.eligibility} /> : null}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No open roles.</p>
            )}
          </section>
          <section aria-labelledby="company-people" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="company-people" className="text-sm font-semibold">
                People ({people.length})
              </h2>
              <PeoplePaste companyId={c.id} companyName={c.name} />
            </div>
            {people.length ? (
              <div className="space-y-2 text-sm" data-testid="company-people">
                {byKind
                  .filter(([, list]) => list.length)
                  .map(([k, list]) => (
                    <div key={k ?? "unset"} data-testid={`people-${k ?? "unset"}`}>
                      <p className="text-xs font-medium text-muted-foreground">
                        {k ? PERSON_KIND_LABELS[k] : "Kind not set"} ({list.length})
                      </p>
                      <ul className="space-y-0.5">
                        {list.map((p) => (
                          <li key={p.id}>
                            {p.name}
                            {p.role ? (
                              <span className="text-muted-foreground"> · {p.role}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Nobody known here yet.</p>
            )}
          </section>
          <section aria-labelledby="company-history" className="space-y-2">
            <h2 id="company-history" className="text-sm font-semibold">
              History
            </h2>
            <ol className="space-y-1 text-sm" data-testid="company-history">
              {history.map((e) => (
                <li key={e.id}>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatDate(e.at, true)}
                  </span>{" "}
                  {e.message}
                  {e.kind === "hiring_post" ? <HiringPost data={e.data} /> : null}
                </li>
              ))}
            </ol>
          </section>
          <section aria-label="Merge" className="border-t pt-4">
            <MergeControl
              id={c.id}
              name={c.name}
              others={companyChoices(d).filter((o) => o.id !== c.id)}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}

/** A hiring post pasted in Offers → Import → "From a post": its text and link (A-0064). */
function HiringPost({ data }: { data: Record<string, unknown> }) {
  const text = typeof data["text"] === "string" ? data["text"] : "";
  const link = typeof data["link"] === "string" ? data["link"] : null;
  return (
    <details className="mt-0.5">
      <summary className="cursor-pointer text-xs text-muted-foreground">Show the post</summary>
      <p className="mt-1 whitespace-pre-wrap text-xs">{text}</p>
      {link ? (
        <a
          href={link}
          target="_blank"
          rel="noreferrer noopener"
          className="text-xs underline underline-offset-4"
        >
          Post link
        </a>
      ) : null}
    </details>
  );
}
