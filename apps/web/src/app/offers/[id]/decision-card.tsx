import {
  currentDismissal,
  getApplicationForOffer,
  getOffer,
  listDrafts,
  listStages,
  nextStepFor,
  offerLinksFor,
  peopleForOffer,
  peopleKnownForOffer,
  scoreHistory,
  type Score,
} from "@job-radar/db";
import { type EligibilityStatus } from "@job-radar/core/eligibility";
import Link from "next/link";
import { EligibilityBadge } from "@/components/eligibility-badge";
import { Pass, PassActions, PassField, PassHeader, PassPrimary } from "@/components/pass";
import { ScoreBadge } from "@/components/score-badge";
import { Badge } from "@/components/ui/badge";
import { applyReview } from "@/lib/apply-review";
import { db } from "@/lib/db";
import {
  ENGAGEMENT_LABELS,
  formatDate,
  formatRate,
  REMOTE_LABELS,
  TRIAGE_LABELS,
} from "@/lib/format";
import { nextAction } from "@/lib/next-action";
import { recruiterMisses } from "@/lib/recruiter-gaps";
import { cvOptions, readPreferences } from "@/lib/profile";
import { OfferActions } from "./offer-actions";
import { RescoreFailed } from "./rescore-failed";

const CAP_REASONS: Record<string, string> = {
  rate: "Capped at 30: the stated rate is below your minimum.",
  right_to_work: "Capped at 30: it requires a right to work you do not have.",
};

/** The Eligibility line (work-eligibility D7): status, cap reason and the offer's own words. */
export function Eligibility({ score }: { score: Score }) {
  if (!score.eligibility)
    return (
      <p className="text-sm text-muted-foreground" data-testid="eligibility">
        <span className="font-medium text-foreground">Eligibility</span> · Eligibility not checked
        yet. Settings → Status → Rescore for eligibility checks it.
      </p>
    );
  const quotes = score.eligibilityEvidence ?? [];
  return (
    <div className="space-y-1.5 text-sm" data-testid="eligibility">
      <p className="flex flex-wrap items-center gap-2">
        <span className="font-medium">Eligibility</span>
        <EligibilityBadge status={score.eligibility as EligibilityStatus} />
        {score.capReason ? (
          <span className="text-muted-foreground">{CAP_REASONS[score.capReason]}</span>
        ) : null}
      </p>
      {quotes.length ? (
        <ul className="space-y-1 border-l-2 pl-3 text-muted-foreground" aria-label="From the offer">
          {quotes.map((q) => (
            <li key={q}>
              <q>{q}</q>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * The decision card (redesign D3): the facts that decide, eligibility with its quote, how a
 * recruiter sees the offer, what they will miss, and one next action from fixed rules. The
 * offer detail and the triage view show the same card.
 */
export async function DecisionCard({
  offerId,
  headingLevel = 1,
  detailHref = `/offers/${offerId}`,
}: {
  offerId: number;
  /** 1 on the offer detail; 2 in the triage view, where the title links to the detail. */
  headingLevel?: 1 | 2;
  detailHref?: string;
}) {
  const d = db();
  const offer = getOffer(d, offerId);
  if (!offer) return null;
  const scores = scoreHistory(d, offerId);
  const current = scores[0];
  const drafts = listDrafts(d, offerId);
  const links = offerLinksFor(d, offerId);
  const application = getApplicationForOffer(d, offerId);
  const stages = listStages(d);
  const nextStep = application ? nextStepFor(d, application.id) : undefined;
  const dismissal = offer.triage === "dismissed" ? currentDismissal(d, offerId) : undefined;
  const offerPeople = {
    people: peopleForOffer(d, offerId),
    known: peopleKnownForOffer(d, offerId),
  };
  const cvChoices = cvOptions();
  const recommendedCv =
    current?.recommendedCv && cvChoices.some((o) => o.id === current.recommendedCv)
      ? current.recommendedCv
      : null;
  const review = application
    ? null
    : applyReview(current, readPreferences().prefs?.scoring.apply_review_below ?? 65);

  const prefs = readPreferences().prefs;
  const thresholds = prefs?.scoring.thresholds ?? { strong: 80, possible: 60 };
  const known = [...offerPeople.people, ...offerPeople.known];
  const contacted = Boolean(application?.contactType && application.contactType !== "none");
  const personToContact =
    !contacted && known[0] ? { name: known[0].name, role: known[0].role } : null;
  const action = nextAction({
    triage: offer.triage,
    eligibility: offer.eligibility,
    score: offer.score,
    thresholds,
    application: application
      ? {
          stage: application.stage,
          closing: stages.find((s) => s.key === application.stage)?.isClosing ?? false,
          nextStep:
            nextStep && !nextStep.doneAt
              ? { description: nextStep.description, dueAt: nextStep.dueAt }
              : null,
          contactRecorded: contacted,
        }
      : null,
    personToContact,
    now: new Date(),
  });
  const requirements = current?.criticalRequirements ?? [];
  // The same list as "What a recruiter will miss" under Why, CV variant gaps included.
  const misses = recruiterMisses(requirements, current?.cvGaps).slice(0, 3);
  const met = requirements.filter((i) => i.status === "met").length;
  const facts = [
    formatRate(offer),
    ENGAGEMENT_LABELS[offer.engagementType],
    REMOTE_LABELS[offer.remotePolicy],
    offer.regions.length ? offer.regions.join(", ") : offer.location,
    offer.postedAt ? `posted ${formatDate(offer.postedAt)}` : null,
    links[0]?.sourceId ?? offer.sourceId,
  ].filter(Boolean);

  return (
    <Pass data-testid="decision-card" aria-label="Decision card">
      <PassHeader
        title={
          headingLevel === 1 ? (
            <h1 className="font-display text-2xl leading-tight sm:text-3xl">{offer.title}</h1>
          ) : (
            <h2 className="font-display text-2xl leading-tight">
              <Link href={detailHref} className="hover:underline">
                {offer.title}
              </Link>
            </h2>
          )
        }
        facts={
          <>
            {offer.companyId ? (
              // The offer links to its company (target-companies "Offers linked to their company").
              <Link
                href={`/companies/${offer.companyId}`}
                className="font-medium text-foreground hover:underline"
                data-testid="company-link"
              >
                {offer.companyName}
              </Link>
            ) : (
              <span className="font-medium text-foreground">{offer.companyName}</span>
            )}
            {offer.companyWebsite ? (
              <>
                {" · "}
                <a
                  href={offer.companyWebsite}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline"
                >
                  website
                </a>
              </>
            ) : null}
            <span data-testid="offer-facts" className="block">
              {facts.join(" · ")}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-2">
              <Badge variant="outline" data-testid="triage-state">
                {TRIAGE_LABELS[offer.triage]}
              </Badge>
              {application ? (
                <Badge data-testid="application-stage">
                  {stages.find((s) => s.key === application.stage)?.label ?? application.stage}
                </Badge>
              ) : null}
            </span>
            {offer.triage === "dismissed" ? (
              <span className="mt-1 block" data-testid="dismiss-reason">
                Dismissed{offer.triageReason ? `: ${offer.triageReason}` : ""}
                {dismissal && !dismissal.learnable ? " (not used for learning)" : ""}
              </span>
            ) : offer.triageReason ? (
              <span className="mt-1 block">Reason: {offer.triageReason}</span>
            ) : null}
          </>
        }
        aside={
          <ScoreBadge
            score={offer.score}
            scoreClass={offer.scoreClass}
            status={offer.scoreStatus}
            ringed={offer.triage === "shortlisted"}
            size="lg"
          />
        }
      />
      <PassPrimary>
        <PassField label="Can I take it?">
          {current ? (
            <Eligibility score={current} />
          ) : (
            <span className="text-muted-foreground">Not scored yet.</span>
          )}
        </PassField>
        <PassField label="How a recruiter sees it">
          {current ? (
            <div data-testid="recruiter-view" className="space-y-1">
              <p>
                <span className="font-display text-2xl tabular-nums">{current.overall}</span>
                {requirements.length ? (
                  <span className="ml-2 text-sm text-muted-foreground">
                    {met}/{requirements.length} must-haves
                  </span>
                ) : null}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                Skills {current.skillsFit} · Seniority {current.seniorityFit} · Rate{" "}
                {current.rateFit} · Location {current.locationFit}
                {current.domainFit !== null ? ` · Domain ${current.domainFit}` : ""}
              </p>
              {offer.scoreStatus === "scoring_failed" ? (
                <RescoreFailed
                  error={offer.scoreError}
                  scoredAt={current.createdAt}
                  className="text-xs"
                />
              ) : null}
            </div>
          ) : (
            <span className="text-muted-foreground">
              {offer.scoreStatus === "scoring_failed"
                ? `Scoring failed: ${offer.scoreError ?? "unknown error"}`
                : offer.scoreStatus === "not_scored"
                  ? "Not scored: the offer was filtered before any LLM call."
                  : "Awaiting score."}
            </span>
          )}
        </PassField>
        <PassField label="What they will miss">
          {current?.criticalRequirements ? (
            misses.length ? (
              <ul className="space-y-0.5 text-sm" data-testid="card-misses">
                {misses.map((i, n) => (
                  <li key={n}>
                    {i.requirement}{" "}
                    <span className="text-xs text-muted-foreground">
                      {i.kind === "missing"
                        ? "missing"
                        : i.kind === "partial"
                          ? "partly met"
                          : "not in the recommended CV"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-sm text-muted-foreground">Nothing obvious.</span>
            )
          ) : (
            <span className="text-sm text-muted-foreground">Must-haves not checked yet.</span>
          )}
        </PassField>
      </PassPrimary>
      <PassActions className="justify-between">
        <p className="min-w-0 text-sm" data-testid="next-action">
          <span className="text-muted-foreground">Next: </span>
          <span className="font-medium">{action.label}</span>
          <span className="block text-xs text-muted-foreground">{action.why}</span>
        </p>
        {/* On a phone the actions stay in reach, in a bar fixed at the bottom (redesign 4.5). */}
        <div
          data-testid="decide-bar"
          className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:border-t max-sm:bg-background/95 max-sm:px-4 max-sm:py-3 max-sm:backdrop-blur"
        >
          <OfferActions
            offerId={offer.id}
            companyName={offer.companyName}
            sourceUrl={offer.applyUrl ?? offer.sourceUrl}
            triage={offer.triage}
            hasApplication={Boolean(application)}
            drafts={drafts.map((dr) => ({
              id: dr.id,
              version: dr.version,
              message: dr.message,
              cvVariant: dr.cvVariant,
            }))}
            cvOptions={cvChoices}
            recommendedCv={recommendedCv}
            review={review}
            snoozedUntil={
              offer.snoozedUntil && offer.snoozedUntil > new Date()
                ? formatDate(offer.snoozedUntil)
                : null
            }
          />
        </div>
      </PassActions>
    </Pass>
  );
}
