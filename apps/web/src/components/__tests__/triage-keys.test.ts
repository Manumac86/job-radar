import { describe, expect, it } from "vitest";
import { keyAction } from "../triage-keys";

const k = (key: string, mods: Partial<KeyboardEvent> = {}) =>
  keyAction({ key, metaKey: false, ctrlKey: false, altKey: false, ...mods });

describe("triage keys (redesign D4)", () => {
  it("maps each key to its action, ignoring case", () => {
    expect([k("j"), k("K"), k("s"), k("D"), k("z"), k("a"), k("o")]).toEqual([
      "next",
      "prev",
      "s",
      "d",
      "z",
      "a",
      "o",
    ]);
    expect([k("Enter"), k("/"), k("?")]).toEqual(["open", "search", "help"]);
  });

  it("never treats a modified key or another key as a shortcut", () => {
    expect(k("s", { metaKey: true })).toBeNull();
    expect(k("d", { ctrlKey: true })).toBeNull();
    expect(k("x")).toBeNull();
    expect(k("1")).toBeNull();
  });
});
