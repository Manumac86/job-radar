import { describe, expect, it } from "vitest";
import { createApplication, moveStage } from "../src/queries/applications";
import { listOffers, setTriage } from "../src/queries/offers";
import { addNote, offerTimeline } from "../src/queries/timeline";
import type { EligibilityValue } from "../src/schema";
import { memoryDb, seedOffer, seedSource } from "./helpers";

function setup() {
  const db = memoryDb();
  seedSource(db);
  const open = seedOffer(db, { title: "Senior AI Engineer", engagementType: "contract" });
  const applied = seedOffer(db, { title: "Staff AI Engineer", engagementType: "contract" });
  const other = seedOffer(db, { title: "PHP Maintainer", engagementType: "full-time" });
  const app = createApplication(db, { offerId: applied.id });
  moveStage(db, app.id, "technical_interview");
  return { db, open, applied, other };
}

describe("offers list and applications", () => {
  it("includes applied offers with their pipeline stage by default", () => {
    const { db, open, applied } = setup();
    const res = listOffers(db, { sort: "title", direction: "asc" });
    expect(res.total).toBe(3);
    expect(res.appliedHidden).toBe(0);
    const byId = new Map(res.rows.map((r) => [r.id, r.applicationStage]));
    expect(byId.get(applied.id)).toBe("technical_interview");
    expect(byId.get(open.id)).toBeNull();
  });

  it("leaves applied offers out of rows and total when excluded, and counts them", () => {
    const { db, applied } = setup();
    const res = listOffers(db, { applied: "exclude" });
    expect(res.rows.map((r) => r.id)).not.toContain(applied.id);
    expect(res.total).toBe(2);
    expect(res.appliedHidden).toBe(1);
  });

  it("combines with the other filters and pagination", () => {
    const { db, open } = setup();
    const contract = listOffers(db, { applied: "exclude", engagementType: ["contract"] });
    expect(contract.rows.map((r) => r.id)).toEqual([open.id]);
    expect(contract).toMatchObject({ total: 1, appliedHidden: 1 });
    const fullTime = listOffers(db, { applied: "exclude", engagementType: ["full-time"] });
    expect(fullTime).toMatchObject({ total: 1, appliedHidden: 0 });
    const page2 = listOffers(db, { applied: "include", limit: 2, offset: 2 });
    expect(page2.rows).toHaveLength(1);
    expect(page2.total).toBe(3);
  });
});

describe("offers list and eligibility (work-eligibility D7)", () => {
  function eligibilitySetup() {
    const db = memoryDb();
    seedSource(db);
    const make = (title: string, eligibility: EligibilityValue | null) =>
      seedOffer(db, { title, normalizedTitle: title.toLowerCase(), eligibility });
    return {
      db,
      eligible: make("Eligible role", "eligible"),
      sponsor: make("Sponsor role", "sponsorship_available"),
      likely: make("Likely role", "likely_not_eligible"),
      not: make("Not role", "not_eligible"),
      unchecked: make("Unchecked role", null),
    };
  }

  it("hides not eligible and likely not eligible offers from rows, total and pages", () => {
    const s = eligibilitySetup();
    const res = listOffers(s.db, { ineligible: "exclude", sort: "title", direction: "asc" });
    expect(res.rows.map((r) => r.title)).toEqual([
      "Eligible role",
      "Sponsor role",
      "Unchecked role",
    ]);
    expect(res).toMatchObject({ total: 3, ineligibleHidden: 2 });
    const page2 = listOffers(s.db, { ineligible: "exclude", sort: "title", limit: 2, offset: 2 });
    expect(page2.rows).toHaveLength(1);
  });

  it("lists them with Show not eligible", () => {
    const s = eligibilitySetup();
    expect(listOffers(s.db, { ineligible: "include" })).toMatchObject({
      total: 5,
      ineligibleHidden: 0,
    });
  });

  it("filters by status, overriding the hiding", () => {
    const s = eligibilitySetup();
    const sponsor = listOffers(s.db, {
      ineligible: "exclude",
      eligibility: ["sponsorship_available"],
    });
    expect(sponsor.rows.map((r) => r.id)).toEqual([s.sponsor.id]);
    const not = listOffers(s.db, { ineligible: "exclude", eligibility: ["not_eligible"] });
    expect(not.rows.map((r) => r.id)).toEqual([s.not.id]);
  });

  it("counts applied and not eligible hidden offers separately", () => {
    const s = eligibilitySetup();
    createApplication(s.db, { offerId: s.not.id });
    createApplication(s.db, { offerId: s.eligible.id });
    const res = listOffers(s.db, { applied: "exclude", ineligible: "exclude" });
    expect(res).toMatchObject({ total: 2, appliedHidden: 1, ineligibleHidden: 1 });
  });
});

describe("via: who made a change (mcp-server D5)", () => {
  it("stores via on triage, application, stage and note timeline events", () => {
    const { db, open } = setup();
    setTriage(db, open.id, "shortlisted", null, { via: "claude-desktop" });
    addNote(db, open.id, "Looks good", "claude-desktop");
    const app = createApplication(db, { offerId: open.id, via: "claude-desktop" });
    moveStage(db, app.id, "screening_call", { via: "claude-desktop" });
    const events = offerTimeline(db, open.id).filter((e) =>
      ["triage_changed", "note", "applied", "stage_changed"].includes(e.kind),
    );
    expect(events.map((e) => [e.kind, e.data["via"]])).toEqual([
      ["triage_changed", "claude-desktop"],
      ["note", "claude-desktop"],
      ["applied", "claude-desktop"],
      ["stage_changed", "claude-desktop"],
    ]);
    // Without via, nothing is added.
    addNote(db, open.id, "From the app");
    expect(offerTimeline(db, open.id).at(-1)?.data).toEqual({});
  });
});
