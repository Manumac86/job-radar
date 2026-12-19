import { afterEach, describe, expect, it, vi } from "vitest";
import { parsePeopleLines, suggestKind } from "../src/outreach";

describe("role to kind (company-people-outreach D1)", () => {
  it.each([
    ["VP Engineering", "decision_maker"],
    ["CTO & Co-founder", "decision_maker"],
    ["Engineering Manager, Platform", "decision_maker"],
    ["Head of Engineering", "decision_maker"],
    ["Technical Recruiter", "recruiter"],
    ["Head of Talent", "recruiter"],
    ["Senior Engineer", "peer"],
    ["Product Designer", null],
    ["Builder of things", null],
    ["", null],
  ] as const)("%s", (role, kind) => {
    expect(suggestKind(role)).toBe(kind);
  });
});

describe("people from pasted text (company-people-outreach D2)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reads each separator, name-and-headline pairs, and skips blank and noise lines", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const people = parsePeopleLines(
      [
        "Jane Roe — VP Engineering",
        "John Doe - Technical Recruiter",
        "Ana Diaz, Senior Engineer",
        "Li Wei | Engineering Manager",
        "Sam Poe\tHead of Talent",
        "",
        "Maria Lopez",
        "· 2nd",
        "Staff Engineer at Contoso",
        "Jane Roe — VP Engineering",
      ].join("\n"),
    );
    expect(people).toEqual([
      { name: "Jane Roe", role: "VP Engineering", kind: "decision_maker" },
      { name: "John Doe", role: "Technical Recruiter", kind: "recruiter" },
      { name: "Ana Diaz", role: "Senior Engineer", kind: "peer" },
      { name: "Li Wei", role: "Engineering Manager", kind: "decision_maker" },
      { name: "Sam Poe", role: "Head of Talent", kind: "recruiter" },
      { name: "Maria Lopez", role: "Staff Engineer at Contoso", kind: "peer" },
    ]);
    // Parsing never reaches the network or a model.
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("joins a name line with a Title Case headline line", () => {
    expect(
      parsePeopleLines(
        "Jane Roe\nCTO\nJohn Doe\nTechnical Recruiter\nAna Diaz\nSenior Software Engineer",
      ),
    ).toEqual([
      { name: "Jane Roe", role: "CTO", kind: "decision_maker" },
      { name: "John Doe", role: "Technical Recruiter", kind: "recruiter" },
      { name: "Ana Diaz", role: "Senior Software Engineer", kind: "peer" },
    ]);
  });

  it("keeps a bare name with no role", () => {
    expect(parsePeopleLines("Jane Roe\nJohn Doe")).toEqual([
      { name: "Jane Roe", role: null, kind: null },
      { name: "John Doe", role: null, kind: null },
    ]);
  });
});

describe("a headline that names the company it is pasted for", () => {
  it("keeps only the role", async () => {
    const { roleWithoutCompany } = await import("../src/outreach");
    expect(roleWithoutCompany("Staff Engineer at Contoso Labs", "Contoso Labs")).toBe(
      "Staff Engineer",
    );
    expect(roleWithoutCompany("Staff Engineer @ contoso labs", "Contoso Labs")).toBe(
      "Staff Engineer",
    );
    expect(roleWithoutCompany("Staff Engineer at Fabrikam", "Contoso Labs")).toBe(
      "Staff Engineer at Fabrikam",
    );
    expect(roleWithoutCompany(null, "Contoso Labs")).toBeNull();
  });
});
