import { describe, expect, it } from "vitest";
import { showSuggestedRate } from "../rate-rule";

describe("suggested rate only for contract work (redesign 4.4)", () => {
  it.each([
    ["contract", true],
    ["full-time", false],
    ["part-time", false],
    ["unknown", false],
  ])("%s → %s", (type, shown) => expect(showSuggestedRate(type)).toBe(shown));
});
