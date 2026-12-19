import { describe, expect, it } from "vitest";
import { highlightSegments } from "../highlight";

describe("must-haves marked in the original text (redesign D3)", () => {
  it("marks each phrase where it occurs, ignoring case, and keeps the text unchanged", () => {
    const text = "We use TypeScript. Kubernetes in production is required. typescript again.";
    const segs = highlightSegments(text, ["TypeScript", "Kubernetes in production"]);
    expect(segs.map((s) => s.text).join("")).toBe(text);
    expect(segs.filter((s) => s.mark).map((s) => s.text)).toEqual([
      "TypeScript",
      "Kubernetes in production",
      "typescript",
    ]);
  });

  it("merges overlapping phrases and ignores very short ones", () => {
    const segs = highlightSegments("Agentic RAG systems", ["Agentic RAG", "RAG systems", "a"]);
    expect(segs).toEqual([{ text: "Agentic RAG systems", mark: true }]);
  });

  it("returns the text as one plain segment when nothing matches", () => {
    expect(highlightSegments("Plain text", ["Rust"])).toEqual([
      { text: "Plain text", mark: false },
    ]);
  });
});
