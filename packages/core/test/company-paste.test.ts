import { describe, expect, it } from "vitest";
import { parseCompanyLines } from "../src/companies/paste";

describe("pasted company lines (target-companies D7)", () => {
  it("reads names with and without a website, whatever the separator", () => {
    expect(
      parseCompanyLines(
        [
          "Contoso\thttps://contoso.example",
          "Fabrikam, fabrikam.example",
          "Litware - https://litware.example/careers",
          "Northwind Health northwind.io",
          "Woodgrove",
          "",
          "  - Tailspin Toys  ",
          "1. Adatum",
        ].join("\n"),
      ),
    ).toEqual([
      { name: "Contoso", website: "https://contoso.example" },
      { name: "Fabrikam", website: "https://fabrikam.example" },
      { name: "Litware", website: "https://litware.example/careers" },
      { name: "Northwind Health", website: "https://northwind.io" },
      { name: "Woodgrove", website: null },
      { name: "Tailspin Toys", website: null },
      { name: "Adatum", website: null },
    ]);
  });

  it("drops repeated names", () => {
    expect(parseCompanyLines("Contoso\ncontoso\nContoso, contoso.example")).toEqual([
      { name: "Contoso", website: null },
    ]);
  });
});
