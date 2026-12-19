// linkedin-post-leads 1.1–1.2: reading a pasted hiring post, on fictional posts.
import { FakeLlmClient } from "@job-radar/core";
import { describe, expect, it } from "vitest";
import {
  ImportError,
  checkPostLink,
  extractPostLeads,
  isLinkedInUrl,
  postOfferExternalId,
  wordsIn,
} from "../src/index";

const TWO_ROLES =
  "Contoso is hiring a Senior AI Engineer and a Product Designer, remote in Europe. Apply at https://jobs.contoso.example/ai or DM me. Also see https://www.linkedin.com/jobs/view/1234567890";

const llm = (reply: unknown) => ({ client: new FakeLlmClient([reply]), model: "haiku" });

describe("extractPostLeads (D2)", () => {
  it("returns the company and both roles, with the application link found in the text", async () => {
    const r = await extractPostLeads(
      TWO_ROLES,
      llm({
        company: "Contoso",
        company_website: null,
        other_companies: false,
        roles: [
          {
            title: "Senior AI Engineer",
            location: "remote in Europe",
            apply_url: "https://jobs.contoso.example/ai",
          },
          {
            title: "Product Designer",
            location: "remote in Europe",
            apply_url: "https://www.linkedin.com/jobs/view/1234567890",
          },
        ],
      }),
    );
    expect(r).toEqual({
      company: { name: "Contoso", website: null },
      roles: [
        {
          title: "Senior AI Engineer",
          location: "remote in Europe",
          applyUrl: "https://jobs.contoso.example/ai",
        },
        // A LinkedIn link is never offered to "Add from its link" (D4).
        { title: "Product Designer", location: "remote in Europe", applyUrl: null },
      ],
      otherCompanies: false,
    });
  });

  it("a post with no role keeps only the company", async () => {
    const r = await extractPostLeads(
      "We are growing the Fabrikam engineering team this quarter, reach out",
      llm({ company: "Fabrikam", company_website: null, other_companies: false, roles: [] }),
    );
    expect(r.company?.name).toBe("Fabrikam");
    expect(r.roles).toEqual([]);
  });

  it("drops an invented title, an invented company, a repeat and a link not in the text", async () => {
    const r = await extractPostLeads(
      TWO_ROLES,
      llm({
        company: "Contoso Labs",
        company_website: null,
        other_companies: false,
        roles: [
          { title: "Staff ML Engineer", location: null, apply_url: null },
          { title: "senior ai engineer", location: null, apply_url: "https://evil.example/x" },
          { title: "Senior AI Engineer", location: null, apply_url: null },
        ],
      }),
    );
    expect(r.company).toBeNull();
    expect(r.roles).toEqual([{ title: "senior ai engineer", location: null, applyUrl: null }]);
  });

  it("asks the model once, as an extraction call, and refuses an empty paste", async () => {
    const l = llm({ company: null, company_website: null, other_companies: true, roles: [] });
    const r = await extractPostLeads("Hiring at two places", l);
    expect(r.otherCompanies).toBe(true);
    expect(l.client.requests).toHaveLength(1);
    expect(l.client.requests[0]).toMatchObject({ kind: "extraction", schemaName: "hiring_post" });
    await expect(extractPostLeads("   ", l)).rejects.toBeInstanceOf(ImportError);
  });
});

describe("post links (D4)", () => {
  it("recognizes LinkedIn and its short links", () => {
    expect(isLinkedInUrl("https://www.linkedin.com/posts/someone_hiring-activity-1")).toBe(true);
    expect(isLinkedInUrl("https://lnkd.in/abc")).toBe(true);
    expect(isLinkedInUrl("https://jobs.contoso.example/ai")).toBe(false);
    expect(isLinkedInUrl("not a link")).toBe(false);
  });

  it("checks the post link like an import link, and allows none", () => {
    expect(checkPostLink("https://www.linkedin.com/feed/update/urn:li:activity:1/")).toBe(
      "https://www.linkedin.com/feed/update/urn:li:activity:1/",
    );
    expect(checkPostLink("")).toBeNull();
    expect(() => checkPostLink("http://localhost:3000/x")).toThrow(ImportError);
  });
});

describe("postOfferExternalId (D3)", () => {
  it("is stable for the same post and title, and differs for another title", () => {
    const a = postOfferExternalId(TWO_ROLES, "Senior AI Engineer");
    expect(a).toMatch(/^post:[0-9a-f]{40}:/);
    expect(postOfferExternalId(`${TWO_ROLES}  `, "Senior AI Engineer")).toBe(a);
    expect(postOfferExternalId(TWO_ROLES, "Product Designer")).not.toBe(a);
  });
});

describe("whole words only (D2, review of A-0064)", () => {
  it("does not find a name inside another word", () => {
    expect(wordsIn("Meta", "We read the metadata daily")).toBe(false);
    expect(wordsIn("AI", "She said hello")).toBe(false);
    expect(wordsIn("AI", "Hiring an AI engineer")).toBe(true);
    expect(wordsIn("Senior AI Engineer", "a senior  AI engineer, remote")).toBe(true);
    expect(wordsIn("Contoso", "Contoso's team")).toBe(true);
  });

  it("keeps a company website only when the post states it", async () => {
    const reply = (site: string) => ({
      company: "Contoso",
      company_website: site,
      other_companies: false,
      roles: [],
    });
    const stated = await extractPostLeads(
      "Contoso (contoso.example) is growing the team",
      llm(reply("contoso.example")),
    );
    expect(stated.company?.website).toBe("https://contoso.example/");
    const invented = await extractPostLeads(
      "Contoso is growing the team",
      llm(reply("https://contoso.example")),
    );
    expect(invented.company?.website).toBeNull();
  });
});
