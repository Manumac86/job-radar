import { describe, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));
const { diffPreferences } = await import("../preferences-panel");

describe("preference changes from the form (gate 5 follow-up)", () => {
  it("a required value cleared in the form is sent as a removal, so the save names the field", () => {
    const before = { pay: { uk: { min: 70000, max: 90000, currency: "GBP" } } };
    const after = { pay: { uk: { min: 70000, max: undefined, currency: "GBP" } } };
    expect(diffPreferences(before, after)).toEqual([{ path: ["pay", "uk", "max"], delete: true }]);
  });

  it("an unchanged form sends nothing", () => {
    const v = { pay: { uk: { min: 1, max: 2, currency: "GBP" } } };
    expect(diffPreferences(v, structuredClone(v))).toEqual([]);
  });
});
