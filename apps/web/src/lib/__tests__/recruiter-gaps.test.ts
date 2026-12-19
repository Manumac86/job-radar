import { describe, expect, it } from "vitest";
import { recruiterMisses, sameGap } from "../recruiter-gaps";

describe("sameGap (recruiter-lens-fit D6)", () => {
  it("matches the same text or whole words contained in the other", () => {
    expect(sameGap("Kubernetes in production", "Kubernetes")).toBe(true);
    expect(sameGap("kubernetes", "Kubernetes")).toBe(true);
    expect(sameGap("Node.js", "Node.js in production")).toBe(true);
  });

  it("never matches part of a word", () => {
    expect(sameGap("Go", "Django")).toBe(false);
    expect(sameGap("Go", "Google Cloud")).toBe(false);
    expect(sameGap("React", "React Native")).toBe(true);
  });
});

describe("recruiterMisses (one list for the card and the Why section)", () => {
  const reqs = [
    { requirement: "TypeScript", status: "met" as const, evidence: "TypeScript" },
    { requirement: "Rust", status: "partial" as const, evidence: "some Rust" },
    { requirement: "Kubernetes in production", status: "missing" as const, evidence: null },
  ];

  it("lists missing, then partly met must-haves, then CV variant gaps not already listed", () => {
    expect(recruiterMisses(reqs, ["Kubernetes", "Terraform"])).toEqual([
      { requirement: "Kubernetes in production", kind: "missing", evidence: null },
      { requirement: "Rust", kind: "partial", evidence: "some Rust" },
      { requirement: "Terraform", kind: "variant", evidence: null },
    ]);
  });

  it("keeps a CV variant gap when every must-have is met", () => {
    expect(recruiterMisses([reqs[0]!], ["Kubernetes"])).toEqual([
      { requirement: "Kubernetes", kind: "variant", evidence: null },
    ]);
  });

  it("is empty when nothing is missing and there are no variant gaps", () => {
    expect(recruiterMisses([reqs[0]!], null)).toEqual([]);
  });
});
