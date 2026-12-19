import { describe, expect, it } from "vitest";
import { recordScore, saveStorySuggestions, storySuggestionsFor } from "../src/index";
import { memoryDb, seedOffer, seedSource } from "./helpers";

const score = (offerId: number) =>
  ({
    offerId,
    overall: 70,
    modelOverall: 70,
    skillsFit: 70,
    seniorityFit: 70,
    rateFit: 70,
    locationFit: 70,
    engagementFit: 70,
    scoreClass: "possible" as const,
    rationale: "Fictional.",
    model: "seed",
  }) as const;

describe("story suggestions (interview-story-bank D3)", () => {
  it("are kept until the story bank or the offer's score changes", () => {
    const db = memoryDb();
    seedSource(db);
    const offer = seedOffer(db);
    recordScore(db, score(offer.id));
    expect(storySuggestionsFor(db, offer.id, "h1")).toBeNull();
    saveStorySuggestions(db, {
      offerId: offer.id,
      items: [{ story_id: "a", requirement: "r", cv_line: null }],
      bankHash: "h1",
      model: "fake",
    });
    expect(storySuggestionsFor(db, offer.id, "h1")?.stale).toBe(false);
    // The owner edits a story: the bank hash changes.
    expect(storySuggestionsFor(db, offer.id, "h2")?.stale).toBe(true);
    // The offer is rescored.
    recordScore(db, score(offer.id));
    expect(storySuggestionsFor(db, offer.id, "h1")?.stale).toBe(true);
    // Suggesting again replaces the row and is current.
    saveStorySuggestions(db, { offerId: offer.id, items: [], bankHash: "h1", model: "fake" });
    expect(storySuggestionsFor(db, offer.id, "h1")).toMatchObject({
      stale: false,
      row: { items: [] },
    });
  });
});
