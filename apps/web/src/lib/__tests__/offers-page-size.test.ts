import { describe, expect, it } from "vitest";
import { OFFERS_PAGE_SIZES, offersPageSize } from "../offers-page-size";

describe("offersPageSize (A-0074)", () => {
  it("offers 10, 25 and 50, with 10 by default", () => {
    expect(OFFERS_PAGE_SIZES).toEqual([10, 25, 50]);
    expect(offersPageSize(undefined)).toBe(10);
  });

  it("keeps a size it offers and ignores anything else", () => {
    expect(offersPageSize("25")).toBe(25);
    expect(offersPageSize("50")).toBe(50);
    expect(offersPageSize("100")).toBe(10);
    expect(offersPageSize("abc")).toBe(10);
    expect(offersPageSize("25.5")).toBe(10);
  });
});
