import { describe, expect, it } from "vitest";
import {
  coverageGroup,
  createApplication,
  moveStage,
  recordScore,
  responsePatterns,
  scoreCalibration,
} from "../src/index";
import type { MarketValue } from "../src/schema";
import { memoryDb, seedOffer, seedSource } from "./helpers";

const score = (offerId: number, overall: number, version: number, at: number, extra = {}) => ({
  offerId,
  overall,
  modelOverall: overall,
  skillsFit: 70,
  seniorityFit: 70,
  rateFit: 70,
  locationFit: 70,
  engagementFit: 70,
  scoreClass: "possible" as const,
  rationale: "Fictional.",
  model: "haiku",
  scoringVersion: version,
  createdAt: new Date(at),
  ...extra,
});

function setup() {
  const db = memoryDb();
  seedSource(db);
  const app = (
    market: MarketValue | null,
    prev: number,
    curr: number | null,
    screening: boolean,
  ) => {
    const o = seedOffer(db, { market });
    recordScore(db, score(o.id, prev, 2, 1, { market }));
    if (curr !== null) recordScore(db, score(o.id, curr, 3, 2, { market }));
    const a = createApplication(db, { offerId: o.id });
    if (screening) moveStage(db, a.id, "screening_call");
    return o;
  };
  return { db, app };
}

describe("score calibration (recruiter-lens-fit D5)", () => {
  it("compares the previous and current score bands with screenings, per market", () => {
    const { db, app } = setup();
    app("home", 85, 65, true);
    app("home", 82, 62, false);
    app("uk", 88, 55, false);
    app("uk", 66, 74, false);
    const r = scoreCalibration(db, 3);
    expect(r).toMatchObject({ applications: 4, withCurrent: 4, withPrevious: 4 });
    const all = r.markets.find((m) => m.market === "all")!;
    expect(all.previous.map((b) => [b.band, b.applications, b.screened])).toEqual([
      ["80+", 3, 1],
      ["70–79", 0, 0],
      ["60–69", 1, 0],
      ["Below 60", 0, 0],
    ]);
    expect(all.current.map((b) => [b.band, b.applications, b.screened, b.rate])).toEqual([
      ["80+", 0, 0, 0],
      ["70–79", 1, 0, 0],
      ["60–69", 2, 1, 0.5],
      ["Below 60", 1, 0, 0],
    ]);
    expect(r.markets.map((m) => m.market)).toEqual(["all", "home", "uk"]);
    // The screening counts as a reply too.
    expect(all.previous[0]!.replied).toBe(1);
  });

  it("with only old scores, the current side is empty", () => {
    const { db, app } = setup();
    app(null, 72, null, false);
    const r = scoreCalibration(db, 3);
    expect(r).toMatchObject({ withCurrent: 0, withPrevious: 1 });
    expect(r.markets.map((m) => m.market)).toEqual(["all", "unknown"]);
  });
});

describe("response patterns by critical requirements (3.3)", () => {
  it("groups by must-have coverage of the latest score", () => {
    const { db } = setup();
    const make = (items: { status: string }[] | null, responded: boolean) => {
      const o = seedOffer(db);
      recordScore(db, score(o.id, 70, 3, 1, items ? { criticalRequirements: items as never } : {}));
      const a = createApplication(db, { offerId: o.id });
      if (responded) moveStage(db, a.id, "screening_call");
    };
    make([{ status: "met" }, { status: "met" }], true);
    make([{ status: "met" }, { status: "partial" }], false);
    make([{ status: "missing" }, { status: "met" }], false);
    make([{ status: "missing" }, { status: "missing" }], false);
    make(null, false);
    make([], false);
    const dim = responsePatterns(db).dimensions.find((d) => d.key === "critical");
    expect(dim?.label).toBe("Critical requirements");
    expect(dim?.rows.map((r) => [r.value, r.applications, r.responded])).toEqual([
      ["All met", 1, 1],
      ["Some partly met", 1, 0],
      ["One missing", 1, 0],
      ["Two or more missing", 1, 0],
      ["Unknown", 1, 0],
      ["No must-haves stated", 1, 0],
    ]);
    expect(coverageGroup("not json")).toBe("Unknown");
  });
});
