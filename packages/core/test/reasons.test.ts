import { describe, expect, it } from "vitest";
import { checkReasonQuotes, checkRedFlagQuotes, normalizeRedFlags } from "../src/scoring/reasons";
import { SCORING_SYSTEM } from "../src/scoring/prompt";
import { modelScoreSchema } from "../src/scoring/schema";

const offer = "Senior Engineer. You will run Kubernetes in production. US residents only.";
const cv = "Led the frontend of an agentic RAG platform in TypeScript.";

describe("sourced reasons (cited-generated-text D2)", () => {
  it.each([
    ["a quote in the offer", "offer", "Kubernetes in production", "Kubernetes in production"],
    ["a quote in the CV", "cv", "agentic RAG platform", "agentic RAG platform"],
    ["a paraphrase, downgraded", "offer", "runs k8s clusters at scale", null],
    ["a quote from the wrong source", "cv", "Kubernetes in production", null],
    ["an empty quote", "offer", "", null],
  ] as const)("%s", (_name, source, quote, kept) => {
    const [r] = checkReasonQuotes([{ text: "A reason.", source, quote }], offer, cv);
    expect(r).toEqual({ text: "A reason.", source, quote: kept });
  });

  it("keeps the reason itself when its quote is dropped", () => {
    expect(
      checkReasonQuotes([{ text: "Strong RAG work.", source: "cv", quote: "made up" }], offer, cv),
    ).toEqual([{ text: "Strong RAG work.", source: "cv", quote: null }]);
  });
});

describe("red flags with the offer's words (cited-generated-text D3)", () => {
  it("keeps a quote found in the offer and drops one that is not", () => {
    expect(
      checkRedFlagQuotes(
        [
          { text: "US residency required", quote: "US residents only" },
          { text: "On-call", quote: "24/7 on-call rotation" },
        ],
        offer,
      ),
    ).toEqual([
      { text: "US residency required", quote: "US residents only" },
      { text: "On-call", quote: null },
    ]);
  });

  it("reads old string flags and new object flags the same way", () => {
    expect(
      normalizeRedFlags(["Rate below minimum", { text: "Office first", quote: "Office 5 days" }]),
    ).toEqual([
      { text: "Rate below minimum", quote: null },
      { text: "Office first", quote: "Office 5 days" },
    ]);
    expect(normalizeRedFlags(null)).toEqual([]);
  });
});

describe("score schema limits (cited-generated-text D1)", () => {
  const reason = { text: "A reason.", source: "offer", quote: null };
  const shape = modelScoreSchema.shape;

  it("rejects four reasons", () => {
    expect(shape.reasons.safeParse([reason, reason, reason, reason]).success).toBe(false);
    expect(shape.reasons.safeParse([reason, reason, reason]).success).toBe(true);
  });

  it("rejects a 141-character reason and a 161-character summary", () => {
    expect(shape.reasons.safeParse([{ ...reason, text: "x".repeat(141) }]).success).toBe(false);
    expect(shape.summary.safeParse("x".repeat(161)).success).toBe(false);
  });
});

describe("scoring prompt asks for sourced, short text (cited-generated-text 2.3)", () => {
  it("asks for a one-line summary, at most three reasons and words copied exactly", () => {
    expect(SCORING_SYSTEM).toContain(
      "summary is the verdict in one line of at most 160 characters",
    );
    expect(SCORING_SYSTEM).toContain("reasons are at most 3");
    expect(SCORING_SYSTEM).toContain("quotes words copied exactly from that source");
    expect(SCORING_SYSTEM).not.toMatch(/2-4 sentences/);
  });
});
