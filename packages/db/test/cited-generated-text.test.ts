import { describe, expect, it } from "vitest";
import { recordScore, scoreHistory } from "../src/index";
import { memoryDb, seedOffer, seedSource } from "./helpers";

const base = (offerId: number) => ({
  offerId,
  overall: 70,
  modelOverall: 70,
  skillsFit: 70,
  seniorityFit: 70,
  rateFit: 70,
  locationFit: 70,
  engagementFit: 70,
  scoreClass: "possible" as const,
  model: "haiku",
});

describe("sourced reasons in storage (cited-generated-text 2.4)", () => {
  it("keeps a version 3 row as before: free rationale, string red flags, no reasons", () => {
    const db = memoryDb();
    seedSource(db);
    const offer = seedOffer(db);
    recordScore(db, {
      ...base(offer.id),
      rationale: "Four free sentences about the fit, from before reasons existed.",
      redFlags: ["Rate below minimum"],
      scoringVersion: 3,
    });
    const [s] = scoreHistory(db, offer.id);
    expect(s).toMatchObject({ reasons: null, redFlags: ["Rate below minimum"] });
  });

  it("stores a version 4 row: summary in rationale, reasons and quoted red flags", () => {
    const db = memoryDb();
    seedSource(db);
    const offer = seedOffer(db);
    const reasons = [
      { text: "Strong RAG overlap.", source: "cv" as const, quote: "agentic RAG platform" },
      { text: "Asks for Rust.", source: "offer" as const, quote: null },
    ];
    recordScore(db, {
      ...base(offer.id),
      rationale: "Good fit with one gap.",
      reasons,
      redFlags: [{ text: "US residency required", quote: "US residents only" }],
      scoringVersion: 4,
    });
    const [s] = scoreHistory(db, offer.id);
    expect(s).toMatchObject({
      rationale: "Good fit with one gap.",
      reasons,
      redFlags: [{ text: "US residency required", quote: "US residents only" }],
    });
  });
});
