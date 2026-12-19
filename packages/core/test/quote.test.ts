import { describe, expect, it } from "vitest";
import { foldText, quoteIn, unquote } from "../src/text/quote";

describe("shared quote check (cited-generated-text D2)", () => {
  it("folds curly quotes, whitespace and case", () => {
    expect(foldText("  We’re  “Remote”\n FIRST ")).toBe(`we're "remote" first`);
  });

  it("strips surrounding quotation marks", () => {
    expect(unquote(" “Kubernetes in production” ")).toBe("Kubernetes in production");
  });

  it("finds a quote in its source after folding", () => {
    expect(quoteIn("kubernetes   IN production", "We run Kubernetes in production daily.")).toBe(
      true,
    );
  });

  it("rejects a paraphrase, an empty quote and one shorter than the minimum", () => {
    const source = "We run Kubernetes in production daily.";
    expect(quoteIn("Kubernetes experience", source)).toBe(false);
    expect(quoteIn("", source)).toBe(false);
    expect(quoteIn(null, source)).toBe(false);
    expect(quoteIn("We run", source, 8)).toBe(false);
  });
});
