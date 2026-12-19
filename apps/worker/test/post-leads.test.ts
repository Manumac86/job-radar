// linkedin-post-leads 2.1–2.2: preview and save of a pasted hiring post, on fictional posts. A
// fetch that fails on any LinkedIn request guards "no request to LinkedIn".
import { FakeLlmClient, LlmBudget, MemoryUsageStore } from "@job-radar/core";
import {
  addTargetCompany,
  companyHistory,
  getOffer,
  updateCompany,
  upsertSource,
} from "@job-radar/db";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { previewPost, savePost } from "../src/ingest/post";
import { ingestOffers } from "../src/ingest/pipeline";
import type { ScoringService } from "../src/scoring/service";
import { testContext } from "./helpers";

const NOW = new Date("2026-12-19T12:00:00Z");
const POST_LINK = "https://www.linkedin.com/posts/someone_hiring-activity-7000000000000000000";
const TWO_ROLES =
  "Contoso is hiring a Senior AI Engineer and a Product Designer, remote in Europe. Apply at https://jobs.contoso.example/ai";
const NO_ROLE = "We are growing the Fabrikam engineering team this quarter, reach out";

const JSON_LD = `<html><head><script type="application/ld+json">${JSON.stringify({
  "@type": "JobPosting",
  title: "Senior AI Engineer",
  hiringOrganization: { name: "Contoso" },
  description: "Build agents.",
  jobLocationType: "TELECOMMUTE",
})}</script></head><body></body></html>`;

let requested: string[] = [];
/** Fails on any LinkedIn request; serves the JSON-LD page for the application link. */
const fetchImpl = (async (input: string | URL | Request) => {
  const url = String(input instanceof Request ? input.url : input);
  requested.push(url);
  if (/linkedin\.com|lnkd\.in/i.test(url)) throw new Error(`LinkedIn request: ${url}`);
  if (url.startsWith("https://jobs.contoso.example/")) return new Response(JSON_LD);
  return new Response("not found", { status: 404 });
}) as typeof fetch;
beforeEach(() => {
  requested = [];
  vi.stubGlobal("fetch", fetchImpl);
});
afterEach(() => vi.unstubAllGlobals());

const twoRolesReply = {
  company: "Contoso",
  company_website: null,
  other_companies: false,
  roles: [
    {
      title: "Senior AI Engineer",
      location: "remote in Europe",
      apply_url: "https://jobs.contoso.example/ai",
    },
    { title: "Product Designer", location: "remote in Europe", apply_url: null },
  ],
};

const offerCount = (c: { db: { $client: { prepare(sql: string): { get(): unknown } } } }) =>
  (c.db.$client.prepare("select count(*) as n from offers").get() as { n: number }).n;

function ctx(replies: unknown[] = []) {
  const c = testContext();
  const enqueue = vi.fn((ids: number[]) => ids.length);
  return {
    ...c,
    enqueue,
    scoring: { isPaused: () => false, enqueue } as unknown as ScoringService,
    llm: {
      client: new FakeLlmClient(replies),
      budget: new LlmBudget(new MemoryUsageStore(), () => ({ scoring: 10, drafts: 10 })),
    },
  };
}

describe("hiring post preview (2.1)", () => {
  it("a new company: both roles, nothing saved, the link only stored", async () => {
    const c = ctx([twoRolesReply]);
    const p = await previewPost(c, { text: TWO_ROLES, link: POST_LINK }, NOW);
    expect(p).toEqual({
      link: POST_LINK,
      company: { name: "Contoso", website: null, known: null },
      roles: [
        {
          title: "Senior AI Engineer",
          location: "remote in Europe",
          applyUrl: "https://jobs.contoso.example/ai",
          knownOfferId: null,
        },
        {
          title: "Product Designer",
          location: "remote in Europe",
          applyUrl: null,
          knownOfferId: null,
        },
      ],
      otherCompanies: false,
    });
    expect(offerCount(c)).toBe(0);
    expect(requested).toEqual([]);
  });

  it("a known company and a known role from an ATS board", async () => {
    const c = ctx([twoRolesReply]);
    upsertSource(c.db, { id: "ashby", type: "ashby", name: "Ashby" });
    const [boardId] = ingestOffers(
      c.db,
      "ashby",
      [
        {
          sourceId: "ashby",
          externalId: "contoso-ai",
          sourceUrl: "https://jobs.ashbyhq.example/contoso/ai",
          title: "Senior AI Engineer",
          companyName: "Contoso",
          remotePolicy: "remote",
          description: "Agents.",
        },
      ],
      c.profile.get()!.preferences,
      NOW,
    ).newOfferIds;
    const p = await previewPost(c, { text: TWO_ROLES }, NOW);
    expect(p.company?.known?.name).toBe("Contoso");
    expect(p.roles.map((r) => r.knownOfferId)).toEqual([boardId, null]);
  });
});

describe("hiring post save (2.2)", () => {
  it("Post naming two roles: two offers added by you, queued, the post as description", async () => {
    const c = ctx();
    const r = await savePost(
      c,
      {
        text: TWO_ROLES,
        link: POST_LINK,
        company: { name: "Contoso" },
        roles: [
          { title: "Senior AI Engineer", location: "remote in Europe", action: "offer" },
          { title: "Product Designer", location: "remote in Europe", action: "offer" },
        ],
        addTarget: true,
      },
      { fetchImpl, now: NOW },
    );
    expect(r.offers.map((o) => [o.title, o.existed, o.via])).toEqual([
      ["Senior AI Engineer", false, "post"],
      ["Product Designer", false, "post"],
    ]);
    for (const o of r.offers) {
      const offer = getOffer(c.db, o.offerId)!;
      expect(offer).toMatchObject({
        sourceId: "manual",
        companyName: "Contoso",
        description: TWO_ROLES,
        sourceUrl: POST_LINK,
        triage: "new",
        scoreStatus: "awaiting_score",
      });
      expect(offer.externalId).toMatch(/^post:[0-9a-f]{40}:/);
    }
    expect(c.enqueue).toHaveBeenCalledTimes(2);
    expect(r.company.targetStatus).toBe("researching");
    const history = companyHistory(c.db, r.company.id);
    expect(history[0]).toMatchObject({ kind: "hiring_post", message: "Hiring post" });
    expect(history[0]!.data).toMatchObject({ text: TWO_ROLES, link: POST_LINK });
    // The post link is stored, never fetched: no request at all.
    expect(requested).toEqual([]);
  });

  it("pasting the same post again reuses the offers", async () => {
    const c = ctx();
    const req = {
      text: TWO_ROLES,
      company: { name: "Contoso" },
      roles: [{ title: "Senior AI Engineer", action: "offer" as const }],
      addTarget: false,
    };
    const first = await savePost(c, req, { now: NOW });
    const again = await savePost(c, req, { now: NOW });
    expect(again.offers[0]).toMatchObject({ offerId: first.offers[0]!.offerId, existed: true });
    expect(offerCount(c)).toBe(1);
  });

  it("a post without any link stores an offer with no page to open", async () => {
    const c = ctx();
    const r = await savePost(
      c,
      {
        text: TWO_ROLES,
        company: { name: "Contoso" },
        roles: [{ title: "Product Designer", action: "offer" }],
        addTarget: false,
      },
      { now: NOW },
    );
    expect(getOffer(c.db, r.offers[0]!.offerId)!.sourceUrl).toBe("about:blank");
    expect(r.company.targetStatus).toBeNull();
  });

  it("Post with an application link: Add from its link runs the link import", async () => {
    const c = ctx();
    const r = await savePost(
      c,
      {
        text: TWO_ROLES,
        link: POST_LINK,
        company: { name: "Contoso" },
        roles: [
          {
            title: "Senior AI Engineer",
            applyUrl: "https://jobs.contoso.example/ai",
            action: "link",
          },
        ],
        addTarget: false,
      },
      { fetchImpl, now: NOW },
    );
    expect(r.errors).toEqual([]);
    expect(r.offers[0]).toMatchObject({ via: "link", existed: false });
    expect(getOffer(c.db, r.offers[0]!.offerId)!.sourceUrl).toBe("https://jobs.contoso.example/ai");
    expect(requested).toEqual(["https://jobs.contoso.example/ai"]);
  });

  it("refuses Add from its link for a LinkedIn link, without requesting it", async () => {
    const c = ctx();
    const r = await savePost(
      c,
      {
        text: TWO_ROLES,
        company: { name: "Contoso" },
        roles: [
          {
            title: "Senior AI Engineer",
            applyUrl: "https://www.linkedin.com/jobs/view/1234567890",
            action: "link",
          },
        ],
        addTarget: true,
      },
      { fetchImpl, now: NOW },
    );
    expect(r.offers).toEqual([]);
    expect(r.errors[0]?.error).toBe("This role has no link Job Radar can read");
    expect(requested).toEqual([]);
  });

  it("never follows a short link that redirects to LinkedIn, and keeps the company as a target", async () => {
    const c = ctx();
    const redirecting = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      requested.push(url);
      if (/linkedin\.com/i.test(url)) throw new Error(`LinkedIn request: ${url}`);
      if (url.startsWith("https://short.example/"))
        return new Response(null, {
          status: 301,
          headers: { location: "https://www.linkedin.com/jobs/view/1234567890" },
        });
      return fetchImpl(input, init);
    }) as typeof fetch;
    const r = await savePost(
      c,
      {
        text: `${TWO_ROLES} https://short.example/x`,
        company: { name: "Contoso" },
        roles: [
          { title: "Senior AI Engineer", applyUrl: "https://short.example/x", action: "link" },
        ],
        addTarget: false,
      },
      { fetchImpl: redirecting, now: NOW },
    );
    expect(r.offers).toEqual([]);
    expect(r.errors).toHaveLength(1);
    // The short link is asked (the fetcher retries once); LinkedIn never is.
    expect(new Set(requested)).toEqual(new Set(["https://short.example/x"]));
    // No role saved: the company is kept as a target (the option is required then).
    expect(r.company.targetStatus).toBe("researching");
  });

  it("Post with no clear role: the company becomes a researching target with the post", async () => {
    const c = ctx();
    const r = await savePost(
      c,
      { text: NO_ROLE, company: { name: "Fabrikam" }, roles: [], addTarget: true },
      { now: NOW },
    );
    expect(r.company).toMatchObject({ name: "Fabrikam", targetStatus: "researching" });
    expect(companyHistory(c.db, r.company.id)[0]).toMatchObject({ kind: "hiring_post" });
  });

  it("requires the target option when no role is saved", async () => {
    const c = ctx();
    await expect(
      savePost(
        c,
        {
          text: NO_ROLE,
          company: { name: "Fabrikam" },
          roles: [{ title: "Engineer", action: "skip" }],
          addTarget: false,
        },
        { now: NOW },
      ),
    ).rejects.toThrow("Save at least one role, or add the company as a target");
  });

  it("Company already a target: stays contacted and gains the hiring post", async () => {
    const c = ctx();
    const { company } = addTargetCompany(c.db, { name: "Contoso", normalizedName: "contoso" });
    updateCompany(c.db, company.id, { targetStatus: "contacted" });
    const r = await savePost(
      c,
      { text: TWO_ROLES, company: { name: "Contoso" }, roles: [], addTarget: true },
      { now: NOW },
    );
    expect(r.company).toMatchObject({ id: company.id, targetStatus: "contacted" });
    expect(companyHistory(c.db, company.id).map((e) => e.kind)).toContain("hiring_post");
  });
});

describe("routes", () => {
  it("previews and saves through the API, and refuses a bad body", async () => {
    const c = ctx([twoRolesReply]);
    const app = createApp(c);
    const preview = await request(app)
      .post("/offers/post/preview")
      .send({ text: TWO_ROLES, link: POST_LINK })
      .expect(200);
    expect(preview.body.roles).toHaveLength(2);
    await request(app).post("/offers/post/preview").send({ text: "" }).expect(400);
    await request(app)
      .post("/offers/post/preview")
      .send({ text: TWO_ROLES, link: "http://localhost:3000/x" })
      .expect(422);
    const saved = await request(app)
      .post("/offers/post/save")
      .send({
        text: TWO_ROLES,
        link: POST_LINK,
        company: { name: "Contoso" },
        roles: [{ title: "Senior AI Engineer", action: "offer" }],
        addTarget: true,
      })
      .expect(201);
    expect(saved.body.offers).toHaveLength(1);
    await request(app)
      .post("/offers/post/save")
      .send({ text: NO_ROLE, company: { name: "Fabrikam" }, roles: [], addTarget: false })
      .expect(422);
    expect(requested.filter((u) => /linkedin/i.test(u))).toEqual([]);
  });
});
