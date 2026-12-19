import { describe, expect, it } from "vitest";
import { REVIEW_CHANGED, applyFormProblem, applyReview, checkApply } from "../apply-review";

describe("recruiter view on Mark as applied (apply-with-context D2)", () => {
  it("shows for a low score, with missing must-haves first and at most three", () => {
    const r = applyReview(
      {
        overall: 58,
        eligibility: "eligible",
        criticalRequirements: [
          { requirement: "Go in production", status: "partial" },
          { requirement: "Kubernetes", status: "missing" },
          { requirement: "TypeScript", status: "met" },
          { requirement: "Rust", status: "missing" },
          { requirement: "On-call", status: "partial" },
        ],
      },
      65,
    );
    expect(r?.score).toBe(58);
    expect(r?.misses).toEqual([
      { requirement: "Kubernetes", status: "missing" },
      { requirement: "Rust", status: "missing" },
      { requirement: "Go in production", status: "partial" },
    ]);
  });

  it("shows for a not-eligible offer whatever the score, with its reason and quote", () => {
    const r = applyReview(
      {
        overall: 82,
        eligibility: "not_eligible",
        eligibilityEvidence: ["You must have the right to work in the UK"],
        capReason: "right_to_work",
      },
      65,
    );
    expect(r?.eligibility).toEqual({
      status: "not_eligible",
      label: "Not eligible",
      quote: "You must have the right to work in the UK",
    });
    expect(r?.capNote).toBe("It requires a right to work you do not have");
  });

  it("shows for a likely-not-eligible offer", () => {
    expect(applyReview({ overall: 90, eligibility: "likely_not_eligible" }, 65)).not.toBeNull();
  });

  it("does not show for a good, eligible fit", () => {
    expect(applyReview({ overall: 82, eligibility: "eligible" }, 65)).toBeNull();
  });

  it("follows the configured level", () => {
    expect(applyReview({ overall: 60, eligibility: "eligible" }, 55)).toBeNull();
    expect(applyReview({ overall: 60, eligibility: "eligible" }, 65)).not.toBeNull();
  });

  it("shows only the score for an older score without eligibility or must-haves", () => {
    expect(applyReview({ overall: 50 }, 65)).toEqual({
      score: 50,
      threshold: 65,
      eligibility: null,
      capNote: null,
      misses: [],
    });
  });

  it("has nothing to review without a score", () => {
    expect(applyReview(null, 65)).toBeNull();
  });
});

describe("Mark as applied form (apply-with-context D1)", () => {
  const complete = {
    variantsExist: true,
    cv: "master",
    contact: "none",
    reviewShown: true,
    reason: "deliberate_bet",
  };

  it("is complete with a CV, a contact and a reason", () => {
    expect(applyFormProblem(complete)).toBeNull();
  });

  it("needs a CV only when variants exist", () => {
    expect(applyFormProblem({ ...complete, cv: null })).toBe("Choose the CV you sent");
    expect(applyFormProblem({ ...complete, cv: null, variantsExist: false })).toBeNull();
  });

  it("always needs a contact, with no default", () => {
    expect(applyFormProblem({ ...complete, contact: null })).toBe("Choose the contact you made");
  });

  it("needs a reason only when the recruiter view is shown", () => {
    expect(applyFormProblem({ ...complete, reason: null })).toBe("Choose why you apply anyway");
    expect(applyFormProblem({ ...complete, reason: null, reviewShown: false })).toBeNull();
  });
});

describe("server check of Mark as applied (apply-with-context D1)", () => {
  const review = applyReview({ overall: 50, eligibility: "eligible" }, 65);
  const base = {
    cv: "master",
    contact: "none",
    reason: "deliberate_bet",
    reviewShown: true,
    review,
    variantsExist: true,
    cvExists: (id: string) => id === "master",
  };

  it("accepts a complete form and keeps the reason only when the view applies", () => {
    expect(checkApply(base)).toEqual({ ok: true, reason: "deliberate_bet" });
    expect(checkApply({ ...base, review: null, reviewShown: false })).toEqual({
      ok: true,
      reason: null,
    });
  });

  it("rejects a missing contact or reason sent by a stale or forged form", () => {
    expect(checkApply({ ...base, contact: null })).toEqual({
      ok: false,
      error: "Choose the contact you made",
    });
    expect(checkApply({ ...base, reason: null })).toEqual({
      ok: false,
      error: "Choose why you apply anyway",
    });
  });

  it("rejects a missing or deleted CV when variants exist", () => {
    expect(checkApply({ ...base, cv: null }).ok).toBe(false);
    expect(checkApply({ ...base, cv: "gone" })).toEqual({
      ok: false,
      error: "That CV variant no longer exists",
    });
  });

  it("asks to reload when the score now needs the view the dialog did not show", () => {
    expect(checkApply({ ...base, reviewShown: false })).toEqual({
      ok: false,
      error: REVIEW_CHANGED,
    });
  });
});
