import { describe, expect, it } from "vitest";
import {
  addInterview,
  createApplication,
  createDraft,
  offerTimeline,
  responsePatterns,
  setApplicationCv,
  suggestedCvSent,
  dashboardMetrics,
  hasAnyOffers,
  insertOffer,
  moveStage,
  navCounts,
  mergeSourceFunnel,
  replyMetrics,
  recordScore,
  setNextStep,
  setTriage,
  upsertCompany,
  upsertEngagement,
  upsertSource,
} from "../src/index";
import type { EligibilityValue, MarketValue } from "../src/schema";
import { memoryDb, seedOffer, seedSource } from "./helpers";

const scoreRow = (offerId: number) => ({
  offerId,
  overall: 70,
  modelOverall: 70,
  skillsFit: 70,
  seniorityFit: 70,
  rateFit: 70,
  locationFit: 70,
  engagementFit: 70,
  scoreClass: "possible" as const,
  rationale: "r",
  model: "haiku",
});

const NOW = new Date("2026-11-15T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

function seed() {
  const db = memoryDb();
  upsertSource(db, { id: "ashby", type: "ashby", name: "Ashby" });
  upsertSource(db, { id: "email_alerts", type: "email_alerts", name: "Email" });
  let n = 0;
  const offer = (source: string, seen: Date, cls?: "strong" | "possible" | "weak") => {
    const c = upsertCompany(db, { name: `C${n}`, normalizedName: `c${n}` });
    const o = insertOffer(db, {
      sourceId: source,
      externalId: String(n++),
      sourceUrl: "https://x.invalid",
      title: "AI Engineer",
      normalizedTitle: "ai engineer",
      companyId: c.id,
      companyName: c.name,
      firstSeenAt: seen,
    });
    if (cls) {
      recordScore(db, {
        offerId: o.id,
        overall: cls === "strong" ? 85 : cls === "possible" ? 65 : 30,
        modelOverall: 85,
        skillsFit: 80,
        seniorityFit: 80,
        rateFit: 80,
        locationFit: 80,
        engagementFit: 80,
        scoreClass: cls,
        rationale: "r",
        model: "haiku",
      });
    }
    return o;
  };
  return { db, offer };
}

describe("dashboard metrics", () => {
  it("is empty when no offers exist", () => {
    const { db } = seed();
    expect(hasAnyOffers(db)).toBe(false);
    expect(dashboardMetrics(db, { days: 30, now: NOW }).totals.offers).toBe(0);
  });

  it("counts offers per day by source and by score class within the period", () => {
    const { db, offer } = seed();
    offer("ashby", daysAgo(1), "strong");
    offer("ashby", daysAgo(1), "weak");
    offer("email_alerts", daysAgo(2), "possible");
    offer("ashby", daysAgo(40), "strong"); // outside 30 days
    const m = dashboardMetrics(db, { days: 30, now: NOW });
    expect(m.totals).toMatchObject({ offers: 3, strong: 1, possible: 1, weak: 1 });
    expect(m.ingestedPerDay).toEqual([
      { day: "2026-11-13", sourceId: "email_alerts", count: 1 },
      { day: "2026-11-14", sourceId: "ashby", count: 2 },
    ]);
    expect(dashboardMetrics(db, { days: 90, now: NOW }).totals.offers).toBe(4);
  });

  it("computes the funnel and response rate per source only from applications created in the window", () => {
    const { db, offer } = seed();
    const a = offer("ashby", daysAgo(20), "strong");
    const b = offer("ashby", daysAgo(20), "strong");
    const c = offer("email_alerts", daysAgo(20), "possible");
    const old = offer("ashby", daysAgo(80), "strong");
    setTriage(db, b.id, "shortlisted");
    const appA = createApplication(db, { offerId: a.id, at: daysAgo(10) });
    createApplication(db, { offerId: b.id, at: daysAgo(10) });
    createApplication(db, { offerId: c.id, at: daysAgo(9) });
    const appOld = createApplication(db, { offerId: old.id, at: daysAgo(60) });
    moveStage(db, appA.id, "screening_call", { at: daysAgo(6) });
    moveStage(db, appA.id, "technical_interview", { at: daysAgo(4) });
    moveStage(db, appOld.id, "screening_call", { at: daysAgo(50) });

    const m = dashboardMetrics(db, { days: 30, now: NOW });
    expect(m.totals.applied).toBe(3);
    expect(m.totals.shortlisted).toBe(1);
    const ashby = m.funnel.find((f) => f.sourceId === "ashby")!;
    expect(ashby.total).toBe(2);
    expect(ashby.reached).toMatchObject({
      applied: 2,
      screening_call: 1,
      technical_interview: 1,
      final_interview: 0,
    });
    expect(m.responses.find((r) => r.sourceId === "ashby")).toEqual({
      sourceId: "ashby",
      applications: 2,
      responded: 1,
      rate: 0.5,
      medianDaysToFirstResponse: 4,
    });
    expect(m.responses.find((r) => r.sourceId === "email_alerts")).toMatchObject({
      rate: 0,
      medianDaysToFirstResponse: null,
    });
  });

  it("lists active engagements, committed hours and the next 7 days", () => {
    const { db, offer } = seed();
    const app = createApplication(db, { offerId: offer("ashby", daysAgo(3)).id });
    upsertEngagement(db, app.id, {
      rateMinor: 9000,
      currency: "EUR",
      ratePeriod: "hour",
      weeklyHours: 24,
      startDate: "2026-12-01",
    });
    addInterview(db, app.id, {
      type: "technical",
      scheduledAt: new Date(NOW.getTime() + 2 * 86_400_000),
      timeZone: "Europe/Madrid",
    });
    addInterview(db, app.id, {
      type: "final",
      scheduledAt: new Date(NOW.getTime() + 9 * 86_400_000),
      timeZone: "Europe/Madrid",
    });
    setNextStep(db, app.id, {
      description: "Send references",
      dueAt: new Date(NOW.getTime() + 86_400_000),
    });
    const m = dashboardMetrics(db, { days: 7, now: NOW });
    expect(m.committedHours).toBe(24);
    expect(m.upcomingInterviews.map((i) => i.type)).toEqual(["technical"]);
    expect(m.dueNextSteps.map((s) => s.description)).toEqual(["Send references"]);
  });
});

describe("CV sent", () => {
  const variants = [
    { id: "tech-lead", name: "Tech Lead" },
    { id: "ai-engineer", name: "AI Engineer" },
  ];

  it("pre-selects the sent draft's variant, else the recommendation, else the master CV", () => {
    const db = memoryDb();
    seedSource(db);
    const a = seedOffer(db);
    const d = createDraft(db, {
      offerId: a.id,
      message: "Hi",
      model: "sonnet",
      cvVariant: "ai-engineer",
      cvVariantName: "AI Engineer",
    });
    expect(suggestedCvSent(db, a.id, d.id, variants)).toEqual({
      id: "ai-engineer",
      name: "AI Engineer",
    });

    const b = seedOffer(db);
    recordScore(db, { ...scoreRow(b.id), recommendedCv: "tech-lead" });
    expect(suggestedCvSent(db, b.id, null, variants)).toEqual({
      id: "tech-lead",
      name: "Tech Lead",
    });

    const c = seedOffer(db);
    recordScore(db, { ...scoreRow(c.id), recommendedCv: "deleted-one" });
    expect(suggestedCvSent(db, c.id, null, variants)).toEqual({ id: "master", name: "Master CV" });
    expect(suggestedCvSent(db, c.id, null, [])).toBeNull();
  });

  it("records it, changes it with a timeline entry, and groups response patterns by it", () => {
    const db = memoryDb();
    seedSource(db);
    const make = (cv: { id: string; name: string } | null, responded: boolean) => {
      const o = seedOffer(db);
      const app = createApplication(db, { offerId: o.id, cv });
      if (responded) moveStage(db, app.id, "screening_call");
      return { o, app };
    };
    const first = make({ id: "tech-lead", name: "Tech Lead" }, true);
    make({ id: "tech-lead", name: "Tech Lead" }, false);
    make({ id: "ai-engineer", name: "AI Engineer" }, false);
    make(null, false);

    const changed = setApplicationCv(db, first.app.id, { id: "master", name: "Master CV" });
    expect(changed).toMatchObject({ cvVariant: "master", cvVariantName: "Master CV" });
    expect(offerTimeline(db, first.o.id).map((e) => e.message)).toContain(
      "CV sent changed to Master CV",
    );

    const cv = responsePatterns(db).dimensions.find((d) => d.key === "cv");
    expect(cv?.label).toBe("CV sent");
    expect(cv?.rows.map((r) => [r.value, r.applications, r.responded])).toEqual([
      ["Master CV", 1, 1],
      ["Tech Lead", 1, 0],
      ["AI Engineer", 1, 0],
      ["Unknown", 1, 0],
    ]);
  });
});

describe("response patterns by market and eligibility (work-eligibility)", () => {
  it("groups applications by market and eligibility, highest rate first", () => {
    const db = memoryDb();
    seedSource(db);
    const make = (
      market: MarketValue | null,
      eligibility: EligibilityValue | null,
      responded: boolean,
      interview = false,
    ) => {
      const o = seedOffer(db, { market, eligibility });
      const app = createApplication(db, { offerId: o.id });
      if (responded) moveStage(db, app.id, interview ? "technical_interview" : "rejected");
    };
    make("home", "eligible", true, true);
    make("home", "eligible", true);
    make("uk", "not_eligible", true);
    make("uk", "not_eligible", false);
    make("uk", "sponsorship_available", false);
    make(null, null, false);

    const dims = responsePatterns(db, { homeCountry: "Spain" }).dimensions;
    const market = dims.find((d) => d.key === "market");
    expect(market?.label).toBe("Market");
    expect(market?.rows.map((r) => [r.value, r.applications, r.responded, r.interviewed])).toEqual([
      ["Home (Spain)", 2, 2, 1],
      ["UK", 3, 1, 0],
      ["Unknown", 1, 0, 0],
    ]);
    const eligibility = dims.find((d) => d.key === "eligibility");
    expect(eligibility?.rows.map((r) => [r.value, r.applications, r.responded])).toEqual([
      ["Eligible", 2, 2],
      ["Not eligible", 2, 1],
      ["Sponsorship available", 1, 0],
      ["Unknown", 1, 0],
    ]);
  });
});

describe("rail counts (redesign D1)", () => {
  it("counts new offers to review and live applications only", () => {
    const db = memoryDb();
    seedSource(db);
    const fresh = seedOffer(db);
    seedOffer(db, { eligibility: "not_eligible" });
    const dismissed = seedOffer(db);
    setTriage(db, dismissed.id, "dismissed");
    const applied = seedOffer(db);
    createApplication(db, { offerId: applied.id });
    const rejected = seedOffer(db);
    const r = createApplication(db, { offerId: rejected.id });
    moveStage(db, r.id, "rejected");
    expect(fresh.triage).toBe("new");
    expect(navCounts(db)).toEqual({ offersToReview: 1, liveApplications: 1 });
  });
});

describe("reply metrics for Metrics (redesign D6)", () => {
  it("rates replies by contact, counts contacts and not-eligible applications", () => {
    const db = memoryDb();
    seedSource(db);
    const at = new Date("2026-12-10T10:00:00Z");
    const mk = (contactType: "referral" | "none", replied: boolean, eligibility?: string) => {
      const o = seedOffer(db, eligibility ? { eligibility: eligibility as EligibilityValue } : {});
      const a = createApplication(db, { offerId: o.id, contactType, at });
      if (replied)
        db.$client
          .prepare("update applications set first_response_at = ? where id = ?")
          .run(at.getTime() + 86_400_000, a.id);
    };
    mk("referral", true);
    mk("referral", true);
    mk("none", false);
    mk("none", true, "not_eligible");
    const r = replyMetrics(db, {
      since: new Date("2026-12-01T00:00:00Z"),
      until: new Date("2026-12-31T00:00:00Z"),
    });
    expect(r).toMatchObject({
      applications: 4,
      replied: 3,
      withContact: 2,
      ineligible: { applications: 1, replied: 1 },
    });
    expect(r.byContact.map((x) => [x.value, x.applications, Math.round(x.rate * 100)])).toEqual([
      ["Referral", 2, 100],
      ["None", 2, 50],
    ]);
    // A window that ends before the applications counts none of them.
    expect(replyMetrics(db, { until: new Date("2026-12-01T00:00:00Z") }).applications).toBe(0);
  });

  it("merges the funnel and the response rate into one row per source", () => {
    expect(
      mergeSourceFunnel(
        [{ sourceId: "ashby", total: 4, reached: { applied: 4, screening_call: 1 } }],
        [
          {
            sourceId: "ashby",
            applications: 4,
            responded: 2,
            rate: 0.5,
            medianDaysToFirstResponse: 3,
          },
        ],
      ),
    ).toEqual([
      {
        sourceId: "ashby",
        applications: 4,
        responded: 2,
        rate: 0.5,
        medianDaysToFirstResponse: 3,
        reached: { applied: 4, screening_call: 1 },
      },
    ]);
  });
});
