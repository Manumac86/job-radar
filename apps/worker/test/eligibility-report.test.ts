import { createApplication, eligibilityReport, recordScore, upsertSource } from "@job-radar/db";
import { ingestOffers } from "../src/ingest/pipeline";
import { describe, expect, it } from "vitest";
import { formatEligibilityReport } from "../src/scoring/eligibility-report";
import { testContext } from "./helpers";

describe("report:eligibility (work-eligibility 4.3)", () => {
  it("prints applications by market × eligibility with capped counts and replies", () => {
    const ctx = testContext();
    upsertSource(ctx.db, { id: "ashby", type: "ashby", name: "Ashby", enabled: true });
    const fixtures = [
      { market: "uk", eligibility: "not_eligible", cap: "right_to_work", replied: true },
      { market: "uk", eligibility: "not_eligible", cap: "right_to_work", replied: false },
      { market: "home", eligibility: "eligible", cap: null, replied: true },
      { market: null, eligibility: null, cap: null, replied: false },
    ] as const;
    const ids = ingestOffers(
      ctx.db,
      "ashby",
      fixtures.map((_, i) => ({
        sourceId: "ashby",
        externalId: `r${i}`,
        sourceUrl: `https://jobs.example.invalid/r${i}`,
        title: `Engineer ${i}`,
        companyName: `Fictional ${i}`,
        remotePolicy: "remote" as const,
        description: "TypeScript.",
      })),
      ctx.profile.get()!.preferences,
    ).newOfferIds;
    fixtures.forEach((f, i) => {
      recordScore(ctx.db, {
        offerId: ids[i]!,
        overall: f.cap ? 30 : 70,
        modelOverall: 70,
        skillsFit: 70,
        seniorityFit: 70,
        rateFit: 50,
        locationFit: 70,
        engagementFit: 70,
        scoreClass: f.cap ? "weak" : "possible",
        rationale: "Fictional score.",
        model: "haiku",
        ...(f.eligibility
          ? { scoringVersion: 2, eligibility: f.eligibility, market: f.market, capReason: f.cap }
          : {}),
      });
      const app = createApplication(ctx.db, { offerId: ids[i]! });
      if (f.replied)
        ctx.db.$client
          .prepare("update applications set first_response_at = ? where id = ?")
          .run(Date.now(), app.id);
    });

    const out = formatEligibilityReport(eligibilityReport(ctx.db), "Portugal");
    const lines = out.split("\n");
    expect(lines[0]).toMatch(
      /^Market\s+Eligibility\s+Applications\s+Capped \(right to work\)\s+Replies\s+Reply rate\s+Interviews$/,
    );
    expect(lines).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^Home \(Portugal\)\s+Eligible\s+1\s+0\s+1\s+100%\s+0$/),
        expect.stringMatching(/^UK\s+Not eligible\s+2\s+2\s+1\s+50%\s+0$/),
        expect.stringMatching(/^Unknown\s+Not checked yet\s+1\s+0\s+0\s+0%\s+0$/),
        expect.stringMatching(/^All\s+4\s+2\s+2\s+50%\s+0$/),
      ]),
    );
    // Home first, UK next, unknown last.
    expect(lines.findIndex((l) => l.startsWith("Home"))).toBeLessThan(
      lines.findIndex((l) => l.startsWith("UK")),
    );
    expect(formatEligibilityReport([], null)).toBe("No applications yet.");
  });
});
