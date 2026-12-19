import { describe, expect, it } from "vitest";
import {
  ashbyAdapter,
  greenhouseAdapter,
  leverAdapter,
  workableAdapter,
} from "../src/adapters/ats";
import { assertNormalized, fixture, fixtureContext } from "./helpers";

describe("ATS adapters (recorded fixtures)", () => {
  it("Greenhouse: decodes escaped HTML and reads location and employment type", async () => {
    const ctx = fixtureContext({ "boards/tailscale/jobs": fixture("greenhouse-tailscale.json") });
    const offers = await greenhouseAdapter.fetchOffers({ ...ctx, sourceId: "greenhouse" });
    expect(offers).toHaveLength(3);
    assertNormalized(offers);
    const first = offers[0]!;
    expect(first.externalId).toMatch(/^tailscale:\d+$/);
    expect(first.companyName).toBe("Tailscale");
    expect(first.location).toBe("Remote (United States)");
    expect(first.remotePolicy).toBe("remote");
    expect(first.regions).toContain("US");
    expect(first.engagementType).toBe("full-time");
    expect(first.description ?? "").not.toMatch(/&lt;|<div/);
    expect((first.description ?? "").length).toBeGreaterThan(200);
    expect(first.postedAt).toBeInstanceOf(Date);
    expect(ctx.urls[0]).toContain("content=true");
  });

  it("Lever: builds description from lists and keeps all locations", async () => {
    const ctx = fixtureContext({ "postings/pigment": fixture("lever-pigment.json") });
    const offers = await leverAdapter.fetchOffers(ctx);
    expect(offers).toHaveLength(3);
    assertNormalized(offers);
    expect(offers[0]!.sourceUrl).toMatch(/^https:\/\/jobs\.lever\.co\/pigment\//);
    expect(offers[0]!.engagementType).toBe("full-time");
    expect(offers.every((o) => o.compensation === null)).toBe(true);
  });

  it("Ashby: reads salary and equity components", async () => {
    const ctx = fixtureContext({ "job-board/livekit": fixture("ashby-livekit.json") });
    const offers = await ashbyAdapter.fetchOffers(ctx);
    expect(offers).toHaveLength(3);
    assertNormalized(offers);
    const paid = offers.find((o) => o.compensation);
    expect(paid?.compensation).toEqual({
      min: 13_500_000,
      max: 30_000_000,
      currency: "USD",
      period: "year",
    });
    expect(offers[0]!.remotePolicy).toBe("remote");
    expect(ctx.urls[0]).toContain("includeCompensation=true");
  });

  it("keeps going when one board fails, and fails the run when all do", async () => {
    const ctx = fixtureContext({});
    await expect(ashbyAdapter.fetchOffers(ctx)).rejects.toThrow(/All 1 ashby boards failed/);
    expect(ctx.logs[0]).toMatch(/LiveKit: HTTP 404/);
  });
});

describe("ATS boards from the company list (ats-target-companies)", () => {
  it("Workable: reads the documented account endpoint and normalizes its jobs", async () => {
    const ctx = fixtureContext(
      { "api/accounts/aimco": fixture("workable-aimco.json") },
      {
        atsBoards: {
          list: () => [{ id: 7, name: "Aimco Fictional", ats: "workable", slug: "aimco" }],
          report: () => {},
        },
      },
    );
    const offers = await workableAdapter.fetchOffers({ ...ctx, sourceId: "workable" });
    expect(offers).toHaveLength(2);
    assertNormalized(offers);
    expect(ctx.urls[0]).toBe("https://www.workable.com/api/accounts/aimco?details=true");
    expect(offers[0]).toMatchObject({
      externalId: "aimco:A1B2C3",
      title: "Senior Platform Engineer",
      companyName: "Aimco Fictional",
      remotePolicy: "remote",
      engagementType: "full-time",
      location: "Lisbon, Portugal",
    });
    expect(offers[0]!.description).toContain("TypeScript");
    expect(offers[1]!.location).toBe("Zurich, Zurich, Switzerland");
    expect(offers[1]!.engagementType).toBe("contract");
  });

  it("reads the boards from the company list and reports each read", async () => {
    const reports: [string, number | null, string | null][] = [];
    const ctx = fixtureContext(
      { "job-board/livekit": fixture("ashby-livekit.json") },
      {
        atsBoards: {
          list: (ats) =>
            ats === "ashby"
              ? [
                  { id: 1, name: "LiveKit", ats: "ashby", slug: "livekit" },
                  { id: 2, name: "Gone Fictional", ats: "ashby", slug: "gone" },
                ]
              : [],
          report: (b, r) => reports.push([b.name, r.openRoles, r.error]),
        },
      },
    );
    const offers = await ashbyAdapter.fetchOffers(ctx);
    expect(offers).toHaveLength(3);
    expect(reports).toEqual([
      ["LiveKit", 3, null],
      ["Gone Fictional", null, expect.stringMatching(/HTTP 404/)],
    ]);
    // The companies file is not read when the company list is given.
    expect(ctx.urls.some((u) => u.includes("tailscale"))).toBe(false);
  });
});
