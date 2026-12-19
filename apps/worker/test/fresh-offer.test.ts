// fresh-offer-alert (A-0052): the alert a scored offer raises, its message and its delivery.
import {
  getOffer,
  listNotifications,
  recordScore,
  upsertSource,
  type EligibilityValue,
  type ScoreClass,
} from "@job-radar/db";
import { describe, expect, it } from "vitest";
import { ingestOffers } from "../src/ingest/pipeline";
import { Notifier } from "../src/notifier";
import {
  freshOfferNotification,
  postingAge,
  strongMatchNotification,
} from "../src/notifications/messages";
import { notifyScoredOffer, scoredOfferAlert } from "../src/notifications/scored";
import { testContext } from "./helpers";

const HOUR = 3_600_000;
const SCORED_AT = new Date("2026-11-15T12:00:00Z");

/** A fictional offer posted `postedHoursAgo` before SCORED_AT (null: no posted date), scored. */
function seed(
  opts: {
    postedHoursAgo?: number | null;
    overall?: number;
    scoreClass?: ScoreClass;
    eligibility?: EligibilityValue | null;
  } = {},
  ctx = testContext(),
) {
  const overall = opts.overall ?? 72;
  upsertSource(ctx.db, { id: "ashby", type: "ashby", name: "Ashby" });
  const posted = opts.postedHoursAgo === undefined ? 20 : opts.postedHoursAgo;
  const [id] = ingestOffers(
    ctx.db,
    "ashby",
    [
      {
        sourceId: "ashby",
        externalId: `fresh-${Math.random()}`,
        sourceUrl: "https://jobs.example.invalid/fresh",
        title: "Applied AI Engineer",
        companyName: `Contoso ${Math.random()}`,
        remotePolicy: "remote",
        description: "LLM evaluation",
        compensation: { min: 8000, max: 8000, currency: "EUR", period: "hour" },
        postedAt: posted === null ? null : new Date(SCORED_AT.getTime() - posted * HOUR),
      },
    ],
    ctx.profile.get()!.preferences,
  ).newOfferIds;
  const score = recordScore(ctx.db, {
    offerId: id!,
    overall,
    modelOverall: overall,
    skillsFit: 75,
    seniorityFit: 70,
    rateFit: 80,
    locationFit: 90,
    engagementFit: 70,
    scoreClass: opts.scoreClass ?? (overall >= 80 ? "strong" : overall >= 65 ? "possible" : "weak"),
    rationale: "Good fit for evaluation work. Rate is in range.",
    redFlags: [],
    serviceLines: [],
    model: "haiku",
    eligibility: opts.eligibility === undefined ? "eligible" : opts.eligibility,
    createdAt: SCORED_AT,
  });
  return { ...ctx, offer: getOffer(ctx.db, id!)!, score };
}

describe("posting age (fresh-offer-alert D3)", () => {
  const at = SCORED_AT;
  const ago = (h: number) => new Date(at.getTime() - h * HOUR);
  it("says hours under 48 hours and days from 48 hours on", () => {
    expect(postingAge(ago(20), at)).toBe("Posted 20 h ago");
    expect(postingAge(ago(5.9), at)).toBe("Posted 5 h ago");
    expect(postingAge(ago(0.2), at)).toBe("Posted less than 1 h ago");
    expect(postingAge(ago(47.9), at)).toBe("Posted 47 h ago");
    expect(postingAge(ago(48), at)).toBe("Posted 2 d ago");
    expect(postingAge(ago(80), at)).toBe("Posted 3 d ago");
  });
  it("is null without a posted date", () => {
    expect(postingAge(null, at)).toBeNull();
  });
});

describe("fresh-offer and strong-match messages", () => {
  it("gives title, company, score, rate, posting age and the first sentence of the rationale", () => {
    const s = seed();
    const n = freshOfferNotification(s.offer, s.score);
    expect(n).toMatchObject({
      kind: "fresh_offer",
      title: `Fresh offer 72: Applied AI Engineer at ${s.offer.companyName}`,
      offerId: s.offer.id,
      dedupeKey: `fresh_offer:${s.offer.id}`,
    });
    expect(n.body).toBe(
      "Score 72 · 80 EUR per hour · Posted 20 h ago\nGood fit for evaluation work.",
    );
  });

  it("adds the posting age to the strong-match alert only when the posted date is known", () => {
    const dated = seed({ postedHoursAgo: 5, overall: 88 });
    expect(strongMatchNotification(dated.offer, dated.score).body.split("\n")[0]).toBe(
      "Score 88 · 80 EUR per hour · Posted 5 h ago",
    );
    const old = seed({ postedHoursAgo: 72, overall: 88 });
    expect(strongMatchNotification(old.offer, old.score).body).toContain("Posted 3 d ago");
    const undated = seed({ postedHoursAgo: null, overall: 88 });
    expect(strongMatchNotification(undated.offer, undated.score).body.split("\n")[0]).toBe(
      "Score 88 · 80 EUR per hour",
    );
  });
});

describe("the alert a scored offer raises (notifications spec)", () => {
  it("Fresh possible match: one fresh-offer alert, posted 20 h ago", () => {
    const s = seed({ postedHoursAgo: 20, overall: 72 });
    const alert = scoredOfferAlert(s.db, s.offer, s.score);
    expect(alert?.kind).toBe("fresh_offer");
    expect(alert?.body).toContain("Posted 20 h ago");
  });

  it("counts sponsorship available as eligible (D4)", () => {
    const s = seed({ eligibility: "sponsorship_available" });
    expect(scoredOfferAlert(s.db, s.offer, s.score)?.kind).toBe("fresh_offer");
  });

  it("Fresh strong match: only the strong-match alert, saying how long ago it was posted", () => {
    const s = seed({ postedHoursAgo: 5, overall: 88 });
    const alert = scoredOfferAlert(s.db, s.offer, s.score);
    expect(alert?.kind).toBe("strong_match");
    expect(alert?.body).toContain("Posted 5 h ago");
  });

  it("Posted too long ago: no alert for an offer posted 3 days ago", () => {
    const s = seed({ postedHoursAgo: 72 });
    expect(scoredOfferAlert(s.db, s.offer, s.score)).toBeNull();
  });

  it("Not eligible: no alert for a likely-not-eligible offer posted 10 hours ago", () => {
    const s = seed({ postedHoursAgo: 10, eligibility: "likely_not_eligible" });
    expect(scoredOfferAlert(s.db, s.offer, s.score)).toBeNull();
    const unknown = seed({ postedHoursAgo: 10, eligibility: null });
    expect(scoredOfferAlert(unknown.db, unknown.offer, unknown.score)).toBeNull();
  });

  it("No posted date: no alert even when first seen and scored within the hour (D2)", () => {
    const s = seed({ postedHoursAgo: null });
    expect(s.offer.firstSeenAt).toBeInstanceOf(Date);
    expect(scoredOfferAlert(s.db, s.offer, s.score)).toBeNull();
  });

  it("no alert below the possible threshold", () => {
    const s = seed({ overall: 50, scoreClass: "weak" });
    expect(scoredOfferAlert(s.db, s.offer, s.score)).toBeNull();
  });

  it("measures the age at scoring time, not at ingestion (D1)", () => {
    const s = seed({ postedHoursAgo: 20 });
    const late = { ...s.score, createdAt: new Date(SCORED_AT.getTime() + 30 * HOUR) };
    expect(scoredOfferAlert(s.db, s.offer, late)).toBeNull();
  });

  it("Rescored: a second qualifying score sends no second alert", () => {
    const s = seed();
    const notifier = new Notifier(s.db);
    const first = notifier.notify(scoredOfferAlert(s.db, s.offer, s.score)!);
    const again = notifier.notify(scoredOfferAlert(s.db, s.offer, s.score)!);
    expect(first).not.toBeNull();
    expect(again).toBeNull();
    expect(listNotifications(s.db).filter((n) => n.kind === "fresh_offer")).toHaveLength(1);
  });

  it("an offer that already had a strong-match alert gets no fresh-offer alert when rescored lower", () => {
    const s = seed({ overall: 88 });
    new Notifier(s.db).notify(scoredOfferAlert(s.db, s.offer, s.score)!);
    const lower = { ...s.score, overall: 72, scoreClass: "possible" as const };
    expect(scoredOfferAlert(s.db, s.offer, lower)).toBeNull();
  });
});

describe("the scoring hook's notify step (review of A-0052)", () => {
  it("sends a fresh possible match, sends nothing for a stale one, and sends a strong one", () => {
    const fresh = seed({ postedHoursAgo: 20 });
    const notifier = new Notifier(fresh.db);
    expect(notifyScoredOffer(fresh.db, notifier, fresh.offer, fresh.score)).toBe("fresh_offer");
    expect(notifyScoredOffer(fresh.db, notifier, fresh.offer, fresh.score)).toBeNull();
    const stale = seed({ postedHoursAgo: 72 });
    expect(
      notifyScoredOffer(stale.db, new Notifier(stale.db), stale.offer, stale.score),
    ).toBeNull();
    expect(listNotifications(stale.db)).toHaveLength(0);
  });

  it("a fresh offer later rescored strong also gets the strong-match alert (D3)", () => {
    const s = seed({ postedHoursAgo: 20 });
    const notifier = new Notifier(s.db);
    notifyScoredOffer(s.db, notifier, s.offer, s.score);
    const strong = { ...s.score, overall: 86, scoreClass: "strong" as const };
    expect(notifyScoredOffer(s.db, notifier, s.offer, strong)).toBe("strong_match");
    expect(
      listNotifications(s.db)
        .map((n) => n.kind)
        .sort(),
    ).toEqual(["fresh_offer", "strong_match"]);
  });
});
