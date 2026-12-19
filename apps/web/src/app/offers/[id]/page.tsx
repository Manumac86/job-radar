import { appTimeZone, dayIn } from "@job-radar/core";
import { MASTER_CV_ID } from "@job-radar/core";
import { ContactLog } from "@/components/outreach/contact-log";
import { OutreachDrafts } from "@/components/outreach/outreach-drafts";
import {
  getApplicationForOffer,
  getOffer,
  interviewsFor,
  listDrafts,
  listStages,
  nextStepFor,
  offerLinksFor,
  offerTimeline,
  emailsForApplication,
  pendingPortalSuggestions,
  portalUpdatesForApplication,
  pendingEmailSuggestions,
  peopleForOffer,
  peopleKnownForOffer,
  scoreHistory,
  type Score,
  latestOutreachDrafts,
  listContacts,
  repostCandidates,
} from "@job-radar/db";
import { ELIGIBILITY_LABELS } from "@job-radar/core/eligibility";
import { DEFAULT_SCORE_WEIGHTS } from "@job-radar/core/profile";
import { weightedOverall } from "@job-radar/core/recruiter";
import { normalizeRedFlags } from "@job-radar/core/reasons";
import { recruiterMisses } from "@/lib/recruiter-gaps";
import { AlertTriangle, ArrowLeft, ExternalLink, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Capped } from "@/components/capped";
import { Fold } from "@/components/fold";
import { RepostNotice } from "./repost-notice";
import { QuickReply } from "@/components/reply/quick-reply";
import { quickReplyProps } from "@/lib/quick-reply";
import {
  readStories,
  StoriesForOffer,
  storiesSummary,
} from "@/components/interview/stories-for-offer";
import { highlightSegments } from "@/lib/highlight";
import { showSuggestedRate } from "@/lib/rate-rule";
import { EmailEntry } from "@/components/email-entry";
import { NoteForm } from "@/components/note-form";
import { PeopleCard } from "@/components/people-card";
import { PortalEntry } from "@/components/portal-entry";
import { db } from "@/lib/db";
import { toEmailView } from "@/lib/emails";
import { toPortalView } from "@/lib/portal-updates";
import { ENGAGEMENT_LABELS, formatDate, formatRate, REMOTE_LABELS } from "@/lib/format";
import { cvName, cvOptions, readPreferences } from "@/lib/profile";
import { companyCardData } from "@/lib/research";
import { CompanyCard } from "./company-card";
import { DraftsPanel } from "./drafts-panel";
import { DecisionCard } from "./decision-card";
import { RescoreButton } from "./rescore-button";
import { RescoreFailed } from "./rescore-failed";
import { TriageKeys } from "@/components/triage-keys";
import { neighbours } from "@/lib/triage-nav";
import { backToOffersHref } from "../back-link";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ list?: string | string[] }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const offer = getOffer(db(), Number((await params).id));
  return { title: offer ? `${offer.title} · ${offer.companyName}` : "Offer" };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm [overflow-wrap:anywhere]">{children || "—"}</dd>
    </div>
  );
}

/** Readable labels for source metadata keys; others are humanized ("seniority_level" → "Seniority level"). */
const META_LABELS: Record<string, string> = {
  via: "Imported via",
  linkedin: "Company on LinkedIn",
};

function metaLabel(key: string): string {
  const label = META_LABELS[key] ?? key.replace(/_/g, " ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function httpUrl(value: unknown): URL | null {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return null;
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** One source metadata entry: links get a full row and a short, wrapping label. */
function MetaField({ name, value }: { name: string; value: unknown }) {
  const url = httpUrl(value);
  if (!url) return <Field label={metaLabel(name)}>{String(value)}</Field>;
  const text = `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}`;
  return (
    <div className="col-span-2">
      <Field label={metaLabel(name)}>
        <a
          href={url.href}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-foreground"
        >
          {text}
        </a>
      </Field>
    </div>
  );
}

/** Job Radar's weighted overall before the rules, for scores with the recruiter lens. */
function weightedBase(s: Score): number | null {
  if (s.transferableFit === null || s.domainFit === null || s.criticalCoverage === null)
    return null;
  return weightedOverall(
    {
      skills_fit: s.skillsFit,
      seniority_fit: s.seniorityFit,
      rate_fit: s.rateFit,
      location_fit: s.locationFit,
      engagement_fit: s.engagementFit,
      transferable_fit: s.transferableFit,
      domain_fit: s.domainFit,
    },
    s.criticalCoverage,
    { ...DEFAULT_SCORE_WEIGHTS, ...(s.weights ?? {}) },
  );
}

/** How the rules changed the score: bonus, penalty or cap (shown under the score). */
function scoreAdjustments(s: Score): string {
  const weighted = weightedBase(s);
  // Recruiter lens: the base is Job Radar's weighted overall; the model's own is shown too.
  const base = weighted ?? s.modelOverall;
  const lead = weighted === null ? `Model ${base}` : `Weighted ${base} (model ${s.modelOverall})`;
  if (s.capReason || (s.overall < base && !s.eligibilityPenalty))
    return s.overall < base ? `Capped from ${base} · ` : weighted === null ? "" : `${lead} · `;
  const parts: string[] = [];
  if (s.eligibilityPenalty)
    parts.push(`−${s.eligibilityPenalty} ${ELIGIBILITY_LABELS.likely_not_eligible.toLowerCase()}`);
  if (s.regionBonus) parts.push(`+${s.regionBonus} preferred region (${s.preferredRegion})`);
  if (!parts.length) return weighted === null ? "" : `${lead} · `;
  return `${lead} · ${parts.join(" · ")} · `;
}

const WEIGHT_LABELS: [keyof typeof DEFAULT_SCORE_WEIGHTS, string][] = [
  ["critical", "must-haves"],
  ["skills", "skills"],
  ["seniority", "seniority"],
  ["transferable", "transferable"],
  ["domain", "domain"],
  ["location", "location"],
  ["engagement", "engagement"],
  ["rate", "rate"],
];

/** "Weights: must-haves 25, skills 20, …" for the tooltip on the score. */
function weightsText(s: Score): string | undefined {
  if (!s.weights) return undefined;
  const w = { ...DEFAULT_SCORE_WEIGHTS, ...s.weights };
  return `Weights: ${WEIGHT_LABELS.map(([k, l]) => `${l} ${w[k]}`).join(", ")}`;
}

type Requirement = NonNullable<Score["criticalRequirements"]>[number];
const REQUIREMENT_STATUS: Record<Requirement["status"], string> = {
  met: "Met",
  partial: "Partly met",
  missing: "Missing",
};

/**
 * "What a recruiter will miss" and the must-haves checklist (recruiter-lens-fit D6): missing,
 * then partly met must-haves, then CV variant gaps not already listed.
 */
function RecruiterLens({ score }: { score: Score }) {
  const items = score.criticalRequirements;
  if (!items)
    return (
      <p className="text-sm text-muted-foreground" data-testid="recruiter-miss">
        <span className="font-medium text-foreground">What a recruiter will miss</span> · Not
        checked yet. Rescoring the offer checks its must-haves.
      </p>
    );
  const misses = recruiterMisses(items, score.cvGaps);
  return (
    <div className="space-y-3 text-sm">
      <section aria-labelledby="recruiter-miss-title" data-testid="recruiter-miss">
        <h3 id="recruiter-miss-title" className="font-medium">
          What a recruiter will miss
        </h3>
        {misses.length ? (
          <ul className="mt-1 space-y-1">
            {misses.map((m, n) => (
              <li key={`${m.kind}-${n}`} className="flex flex-wrap items-baseline gap-x-2">
                <span>{m.requirement}</span>
                <span className="text-xs text-muted-foreground">
                  {m.kind === "variant" ? "Not in the recommended CV" : REQUIREMENT_STATUS[m.kind]}
                  {m.evidence ? ` · your CV: “${m.evidence}”` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-muted-foreground">Nothing obvious is missing.</p>
        )}
      </section>
      {items.length ? (
        <details>
          <summary className="cursor-pointer text-muted-foreground">
            Must-haves ({items.filter((i) => i.status === "met").length} of {items.length} met)
          </summary>
          <ul className="mt-2 space-y-1" aria-label="Must-haves" data-testid="must-haves">
            {items.map((i, n) => (
              <li key={`must-${n}`} className="flex flex-wrap items-baseline gap-x-2">
                <span className="w-20 shrink-0 text-xs text-muted-foreground">
                  {REQUIREMENT_STATUS[i.status]}
                </span>
                <span>{i.requirement}</span>
                {i.evidence ? (
                  <span className="text-xs text-muted-foreground">“{i.evidence}”</span>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

const REASON_SOURCE: Record<"offer" | "cv", string> = { offer: "Offer", cv: "Your CV" };

/**
 * Up to three reasons with their source and checked quote (cited-generated-text D1, D2).
 * Scores before version 4 have none and show their rationale alone, as before.
 */
function ScoreReasons({ score }: { score: Score }) {
  if (!score.reasons?.length) return null;
  return (
    <ul className="space-y-1.5 text-sm" aria-label="Reasons" data-testid="score-reasons">
      {score.reasons.map((r, n) => (
        <li key={n}>
          {r.text}{" "}
          <span className="text-xs text-muted-foreground">
            {r.quote ? `${REASON_SOURCE[r.source]}: “${r.quote}”` : "No source"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function SubScore({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span>{label}</span>
        <span className="tabular-nums">{value}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-muted">
        <div className="h-1.5 rounded-full bg-foreground/70" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export default async function OfferPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const listParam = (await searchParams).list;
  const back = backToOffersHref(listParam);
  const offerId = Number((await params).id);
  if (!Number.isInteger(offerId)) notFound();
  const d = db();
  const offer = getOffer(d, offerId);
  if (!offer) notFound();
  // A repost merged into another offer opens the offer it was kept as (conversations-and-reposts D4).
  if (offer.mergedInto) redirect(`/offers/${offer.mergedInto}`);
  const reposts = repostCandidates(d, offer.id).map((c) => ({
    id: c.id,
    title: c.title,
    firstSeen: c.firstSeenAt.toISOString().slice(0, 10),
    source: c.sourceId,
  }));
  const scores = scoreHistory(d, offerId);
  const current = scores[0];
  const drafts = listDrafts(d, offerId);
  const links = offerLinksFor(d, offerId);
  const timeline = offerTimeline(d, offerId).reverse();
  const toPersonView = (p: ReturnType<typeof peopleForOffer>[number]) => ({
    id: p.id,
    name: p.name,
    role: p.role,
    companyName: p.companyName,
    linkedinUrl: p.linkedinUrl,
    email: p.email,
    phone: p.phone,
    other: p.other,
    note: p.note,
    kind: p.kind,
  });
  const offerPeople = {
    people: peopleForOffer(d, offerId).map(toPersonView),
    known: peopleKnownForOffer(d, offerId).map(toPersonView),
  };
  // People on the offer first, then the others known at its company (company-people-outreach).
  const reachable = [...offerPeople.people, ...offerPeople.known].map((p) => ({
    id: p.id,
    name: p.name,
  }));
  const stories = readStories(d, offerId, offer.title);
  const { prefs: replyPrefs } = readPreferences();
  const application = getApplicationForOffer(d, offerId);
  const suggestionCandidates = new Map(
    pendingEmailSuggestions(d).map((s) => [s.email.id, s.candidates]),
  );
  const emailsById = new Map(
    (application ? emailsForApplication(d, application.id) : []).map((e) => [
      e.id,
      toEmailView(e, suggestionCandidates.get(e.id)),
    ]),
  );
  const portalCandidates = new Map(
    pendingPortalSuggestions(d).map((s) => [s.update.id, s.candidates]),
  );
  // The latest state of each portal update is shown once, at its newest timeline entry.
  const portalById = new Map(
    (application ? portalUpdatesForApplication(d, application.id) : []).map((u) => [
      u.id,
      toPortalView(
        u,
        portalCandidates.get(u.id),
        (key) => listStages(d).find((s) => s.key === key)?.label ?? key,
      ),
    ]),
  );
  const portalShown = new Set<number>();
  const interviews = application ? interviewsFor(d, application.id) : [];
  const nextStep = application ? nextStepFor(d, application.id) : undefined;
  const meta = offer.companyMeta;
  const simpleApplyMatch = simpleApplyMatchOf(offer.raw);
  const company = companyCardData(offer);
  const cvChoices = cvOptions();
  const recommendedCv =
    current?.recommendedCv && cvChoices.some((o) => o.id === current.recommendedCv)
      ? current.recommendedCv
      : null;

  // The folds below the decision card mark the must-haves and summarize the facts.
  const requirements = current?.criticalRequirements ?? [];
  const facts = [
    formatRate(offer),
    ENGAGEMENT_LABELS[offer.engagementType],
    REMOTE_LABELS[offer.remotePolicy],
    offer.regions.length ? offer.regions.join(", ") : offer.location,
    offer.postedAt ? `posted ${formatDate(offer.postedAt)}` : null,
    links[0]?.sourceId ?? offer.sourceId,
  ].filter(Boolean);
  const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
  const latestDraft = drafts[0];

  return (
    <div className="space-y-6 max-sm:pb-32">
      <Link
        href={back}
        className="-mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden /> Back to offers
      </Link>

      <RepostNotice offerId={offer.id} candidates={reposts} />
      <DecisionCard offerId={offer.id} />
      {/* J and K follow the list the offer was opened from (redesign D4). */}
      <TriageKeys
        {...neighbours(
          offer.id,
          new URLSearchParams(typeof listParam === "string" ? listParam : "").toString(),
        )}
        openHref={null}
      />

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          {/* The owner's stories for this offer, folded below the card (interview-story-bank D5). */}
          <Fold
            id="stories"
            testId="fold-stories"
            title="Stories for this offer"
            summary={storiesSummary(stories)}
          >
            <StoriesForOffer offerId={offer.id} data={stories} />
          </Fold>
          {/* A recruiter's first questions, answered from the profile (pay-and-quick-reply D5). */}
          <Fold
            id="quick-reply"
            testId="fold-quick-reply"
            title="Quick reply"
            summary="Answer a recruiter's first questions from your profile"
          >
            <QuickReply
              {...quickReplyProps(replyPrefs, {
                engagementType: offer.engagementType,
                market: offer.market,
                location: offer.location,
                description: offer.description,
                cvVariant:
                  current?.recommendedCv && current.recommendedCv !== MASTER_CV_ID
                    ? cvName(current.recommendedCv)
                    : null,
              })}
            />
          </Fold>
          <Fold
            id="why"
            testId="fold-why"
            title={current ? `Why ${current.overall}` : "Score"}
            summary={current?.rationale}
          >
            {current ? (
              <div className="space-y-4">
                {offer.scoreStatus === "scoring_failed" ? (
                  <RescoreFailed error={offer.scoreError} scoredAt={current.createdAt} />
                ) : null}
                <p className="text-sm">{current.rationale}</p>
                <ScoreReasons score={current} />
                <div className="grid gap-3 sm:grid-cols-5">
                  <SubScore label="Skills" value={current.skillsFit} />
                  <SubScore label="Seniority" value={current.seniorityFit} />
                  <SubScore label="Rate" value={current.rateFit} />
                  <SubScore label="Location" value={current.locationFit} />
                  <SubScore label="Engagement" value={current.engagementFit} />
                  {current.criticalCoverage !== null ? (
                    <SubScore label="Must-haves" value={current.criticalCoverage} />
                  ) : null}
                  {current.transferableFit !== null ? (
                    <SubScore label="Transferable" value={current.transferableFit} />
                  ) : null}
                  {current.domainFit !== null ? (
                    <SubScore label="Domain" value={current.domainFit} />
                  ) : null}
                </div>
                <RecruiterLens score={current} />
                {current.recommendedCv ? (
                  // Its gaps are listed once, under What a recruiter will miss (redesign F1).
                  <p className="flex items-center gap-1.5 text-sm" data-testid="cv-recommendation">
                    <FileText className="size-4" aria-hidden />
                    <span>
                      Recommended CV: {cvName(current.recommendedCv)}
                      {current.cvReason ? (
                        <span className="block text-muted-foreground">{current.cvReason}</span>
                      ) : null}
                    </span>
                  </p>
                ) : null}
                {current.redFlags.length ? (
                  <ul className="space-y-1" data-testid="red-flags">
                    <Capped
                      items={normalizeRedFlags(current.redFlags)}
                      render={(flag) => (
                        <li
                          key={flag.text}
                          className="flex items-start gap-2 text-sm text-destructive"
                        >
                          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                          <span>
                            {flag.text}
                            {flag.quote ? (
                              <span className="block text-xs text-muted-foreground">
                                Offer: “{flag.quote}”
                              </span>
                            ) : null}
                          </span>
                        </li>
                      )}
                    />
                  </ul>
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    {current.serviceLines.length
                      ? `Service lines: ${current.serviceLines.join(", ")} · `
                      : ""}
                    <span title={weightsText(current)}>{scoreAdjustments(current)}</span>
                    {current.model} · {formatDate(current.createdAt, true)}
                  </p>
                  <RescoreButton
                    offerId={offer.id}
                    scoreStatus={offer.scoreStatus}
                    filtered={offer.triage === "filtered"}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                  {offer.scoreStatus === "scoring_failed"
                    ? `Scoring failed: ${offer.scoreError ?? "unknown error"}`
                    : "No score yet."}
                </p>
                <RescoreButton
                  offerId={offer.id}
                  scoreStatus={offer.scoreStatus}
                  filtered={offer.triage === "filtered"}
                />
              </div>
            )}
          </Fold>

          <Fold
            id="draft"
            testId="fold-draft"
            title="Draft"
            summary={
              latestDraft
                ? `v${latestDraft.version} · ${words(latestDraft.message)} words`
                : "No draft yet"
            }
          >
            <DraftsPanel
              offerId={offer.id}
              showRate={showSuggestedRate(offer.engagementType)}
              drafts={drafts.map((dr) => ({
                id: dr.id,
                version: dr.version,
                message: dr.message,
                screeningAnswers: dr.screeningAnswers,
                suggestedRate: dr.suggestedRate,
                verifyBeforeSending: dr.verifyBeforeSending,
                claims: dr.claims ?? [],
                companyFactsUsed: dr.companyFactsUsed,
                instruction: dr.instruction,
                model: dr.model,
                createdAt: formatDate(dr.createdAt, true),
                cvVariantName: dr.cvVariantName,
              }))}
              cvOptions={cvChoices}
              recommendedCv={recommendedCv}
            />
          </Fold>

          {company ? (
            <Fold
              id="company"
              testId="fold-company"
              title="Company"
              summary={
                company.researched
                  ? `Researched ${company.researched}`
                  : (company.message ?? "Not researched yet")
              }
            >
              <CompanyCard offerId={offer.id} companyName={offer.companyName} data={company} />
            </Fold>
          ) : null}

          <Fold
            id="description"
            testId="fold-description"
            title="Description"
            summary={
              requirements.length
                ? "The offer's own text, with its must-haves marked"
                : "The offer's own text"
            }
          >
            <div
              className="max-h-[32rem] overflow-y-auto text-sm whitespace-pre-wrap"
              data-testid="description"
            >
              {offer.description
                ? highlightSegments(
                    offer.description,
                    requirements.map((r) => r.requirement),
                  ).map((seg, n) =>
                    seg.mark ? (
                      <mark key={n} className="rounded-sm bg-link/15 px-0.5 text-foreground">
                        {seg.text}
                      </mark>
                    ) : (
                      <span key={n}>{seg.text}</span>
                    ),
                  )
                : "No description."}
            </div>
          </Fold>

          <Fold id="details" testId="fold-details" title="All details" summary={facts.join(" · ")}>
            <dl className="grid grid-cols-2 gap-3" data-testid="offer-details">
              <Field label="Rate">{formatRate(offer)}</Field>
              <Field label="Engagement">{ENGAGEMENT_LABELS[offer.engagementType]}</Field>
              <Field label="Remote">{REMOTE_LABELS[offer.remotePolicy]}</Field>
              <Field label="Regions">{offer.regions.join(", ")}</Field>
              <div className="col-span-2">
                <Field label="Location">{offer.location}</Field>
              </div>
              <Field label="Posted">{formatDate(offer.postedAt)}</Field>
              <Field label="First seen">{formatDate(offer.firstSeenAt)}</Field>
              {offer.equityMin !== null ? (
                <Field label="Equity">
                  {offer.equityMin}% – {offer.equityMax ?? offer.equityMin}%
                </Field>
              ) : null}
              <Field label="Apply via">{offer.applyMethod}</Field>
              {simpleApplyMatch !== null ? (
                <Field label="SimpleApply match">{simpleApplyMatch}% (not used in the score)</Field>
              ) : null}
              {offer.skills.length ? (
                <div className="col-span-2">
                  <Field label="Skills">{offer.skills.join(", ")}</Field>
                </div>
              ) : null}
              {Object.entries(meta)
                .filter(([, v]) => v !== null && v !== undefined && v !== "")
                .map(([k, v]) => (
                  <MetaField key={k} name={k} value={v} />
                ))}
            </dl>
          </Fold>

          {scores.length > 1 ? (
            <Fold id="score-history" title="Score history" summary={`${scores.length} scores`}>
              <ul className="space-y-1 text-sm" data-testid="score-history">
                {scores.map((sc) => (
                  <li key={sc.id} className="tabular-nums">
                    {formatDate(sc.createdAt, true)} — {sc.overall} ({sc.scoreClass}) · {sc.model}
                  </li>
                ))}
              </ul>
            </Fold>
          ) : null}

          <Fold
            id="timeline"
            testId="fold-timeline"
            title="Timeline"
            summary={
              timeline[0]
                ? `${formatDate(timeline[0].at, true)} · ${timeline[0].message}`
                : "Nothing yet"
            }
          >
            <ol className="space-y-2 text-sm" data-testid="timeline">
              {timeline.map((e) => {
                const email =
                  e.kind === "email" ? emailsById.get(Number(e.data["emailId"])) : undefined;
                const fromEmail = e.kind === "stage_changed" && e.data["source"] === "email";
                const fromPortal = e.kind === "stage_changed" && e.data["source"] === "greenhouse";
                const portalId = Number(e.data["portalApplicationId"]);
                const portalUpdate =
                  e.kind === "portal_status" && !portalShown.has(portalId)
                    ? portalById.get(portalId)
                    : undefined;
                if (portalUpdate) portalShown.add(portalId);
                return (
                  <li key={e.id}>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDate(e.at, true)}
                      {fromEmail ? " · from email" : ""}
                      {fromPortal ? " · from MyGreenhouse" : ""}
                      {e.data["via"] === "claude-desktop" ? " · via Claude Desktop" : ""}
                    </span>
                    {email ? (
                      <EmailEntry email={email} />
                    ) : portalUpdate ? (
                      <PortalEntry update={portalUpdate} />
                    ) : e.kind === "note" ? (
                      <div
                        className="[overflow-wrap:anywhere] whitespace-pre-line"
                        data-testid="timeline-note"
                      >
                        <span className="mr-1 rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                          Note
                        </span>
                        {e.message}
                      </div>
                    ) : (
                      <div className="[overflow-wrap:anywhere]">{e.message}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </Fold>
        </div>

        <aside className="min-w-0 space-y-6" aria-label="Application, people and sources">
          {application ? (
            <section aria-labelledby="application-title" className="space-y-2 text-sm">
              <h2 id="application-title" className="font-semibold">
                Application
              </h2>
              <p>
                Applied {formatDate(application.appliedAt)} ·{" "}
                <Link href="/pipeline" className="underline">
                  open pipeline
                </Link>
              </p>
              {nextStep && !nextStep.doneAt ? (
                <p>
                  Next step: {nextStep.description}
                  {nextStep.dueAt ? ` (due ${formatDate(nextStep.dueAt)})` : ""}
                </p>
              ) : null}
              {interviews.length ? (
                <ul className="space-y-1">
                  {interviews.map((i) => (
                    <li key={i.id}>
                      {formatDate(i.scheduledAt, true)} — {i.type.replace(/_/g, " ")}
                      {i.outcome ? ` · ${i.outcome}` : ""}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">No interviews yet.</p>
              )}
            </section>
          ) : null}

          <section aria-labelledby="people-title" className="space-y-2">
            <h2 id="people-title" className="text-sm font-semibold">
              People
            </h2>
            <PeopleCard offerId={offer.id} companyName={offer.companyName} initial={offerPeople} />
          </section>

          {offer.companyId ? (
            <section aria-labelledby="offer-outreach" className="space-y-2">
              <h2 id="offer-outreach" className="text-sm font-semibold">
                Referral and outreach
              </h2>
              <OutreachDrafts
                companyId={offer.companyId}
                offerId={offer.id}
                drafts={latestOutreachDrafts(d, offer.companyId, offer.id)}
                people={reachable}
              />
            </section>
          ) : null}

          <section aria-labelledby="offer-contacts" className="space-y-2">
            <h2 id="offer-contacts" className="text-sm font-semibold">
              Contact log
            </h2>
            <ContactLog
              entries={listContacts(d, { offerId: offer.id })}
              people={reachable}
              offerId={offer.id}
              today={dayIn(new Date(), appTimeZone())}
            />
          </section>

          <section aria-labelledby="note-title" className="space-y-2">
            <h2 id="note-title" className="text-sm font-semibold">
              Add to the timeline
            </h2>
            <NoteForm offerId={offer.id} />
          </section>

          <section aria-labelledby="sources-title" className="space-y-2 text-sm">
            <h2 id="sources-title" className="font-semibold">
              Source links
            </h2>
            <ul className="space-y-2">
              {links.map((l) => (
                <li key={l.id}>
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 hover:underline"
                  >
                    {l.sourceId} <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

/** SimpleApply's own match %, kept as metadata only (simpleapply-source spec). */
function simpleApplyMatchOf(raw: unknown): number | null {
  if (!raw || typeof raw !== "object") return null;
  const v = (raw as Record<string, unknown>)["simpleapplyMatch"];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
