import { describe, expect, it } from "vitest";
import { likelySameRole } from "../src/index";

describe("repost titles (conversations-and-reposts D3)", () => {
  it.each([
    ["Senior Frontend Engineer (React)", "Senior Frontend Engineer", true],
    ["Frontend Engineer, Senior", "Senior Frontend Engineer", true],
    ["Senior Frontend Engineer", "Data Engineer", false],
    ["Engineer", "Engineer", false],
    ["Staff Platform Engineer", "Senior Platform Engineer", false],
  ] as const)("%s / %s → %s", (a, b, same) => {
    expect(likelySameRole(a, b)).toBe(same);
  });
});
