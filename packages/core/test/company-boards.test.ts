import { describe, expect, it } from "vitest";
import { boardFromCareersUrl } from "../src/companies/boards";

describe("board from a careers URL (ats-target-companies D3)", () => {
  it.each([
    ["https://boards.greenhouse.io/contoso", "greenhouse", "contoso"],
    ["https://job-boards.greenhouse.io/contoso/jobs/123", "greenhouse", "contoso"],
    ["https://jobs.lever.co/contoso?team=eng", "lever", "contoso"],
    ["https://boards.greenhouse.io/embed/job_board?for=contoso", "greenhouse", "contoso"],
    ["https://jobs.ashbyhq.com/contoso", "ashby", "contoso"],
    ["https://apply.workable.com/contoso/", "workable", "contoso"],
    ["https://contoso.workable.com", "workable", "contoso"],
    ["jobs.ashbyhq.com/contoso", "ashby", "contoso"],
  ] as const)("%s", (url, ats, slug) => {
    expect(boardFromCareersUrl(url)).toEqual({ ats, slug });
  });

  it("returns null for an unknown careers page or a board URL without a slug", () => {
    expect(boardFromCareersUrl("https://contoso.example/careers")).toBeNull();
    expect(boardFromCareersUrl("https://jobs.lever.co/")).toBeNull();
    expect(boardFromCareersUrl("not a url at all")).toBeNull();
    expect(boardFromCareersUrl("https://apply.workable.com/j/A1B2C3")).toBeNull();
    expect(boardFromCareersUrl("https://jobs.eu.lever.co/contoso")).toBeNull();
  });
});
