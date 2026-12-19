import { describe, expect, it } from "vitest";
import { nextAction, type NextActionInput } from "../next-action";

const now = new Date("2026-12-17T10:00:00Z");
const base: NextActionInput = {
  triage: "new",
  eligibility: "eligible",
  score: 70,
  thresholds: { strong: 80, possible: 60 },
  application: null,
  personToContact: null,
  now,
};

describe("next action rules (redesign D3)", () => {
  it.each([
    ["not eligible: dismiss", { eligibility: "not_eligible" }, "dismiss"],
    [
      "known person not contacted: message them",
      { triage: "shortlisted", personToContact: { name: "Jane Roe", role: "VP Engineering" } },
      "message",
    ],
    ["shortlisted with no contact: apply", { triage: "shortlisted" }, "apply"],
    ["strong new offer: shortlist", { score: 86 }, "shortlist"],
    ["below possible: dismiss", { score: 42 }, "dismiss"],
    ["possible: decide", { score: 70 }, "decide"],
    ["dismissed: restore", { triage: "dismissed" }, "restore"],
  ] as const)("%s", (_name, over, kind) => {
    expect(nextAction({ ...base, ...over } as NextActionInput).kind).toBe(kind);
  });

  it("applied with a next step due: do it", () => {
    const a = nextAction({
      ...base,
      application: {
        stage: "applied",
        closing: false,
        nextStep: { description: "Send the take-home", dueAt: new Date("2026-12-16T00:00:00Z") },
        contactRecorded: true,
      },
    });
    expect(a).toEqual({ kind: "next_step", label: "Send the take-home", why: "Next step due now" });
  });

  it("applied with nothing due: wait, or message a known person when no contact was made", () => {
    const app = { stage: "applied", closing: false, nextStep: null, contactRecorded: false };
    expect(nextAction({ ...base, application: app }).kind).toBe("wait");
    expect(
      nextAction({ ...base, application: app, personToContact: { name: "Jo", role: null } }),
    ).toMatchObject({ kind: "message", label: "Message Jo" });
  });

  it("a closed process needs nothing", () => {
    expect(
      nextAction({
        ...base,
        application: { stage: "rejected", closing: true, nextStep: null, contactRecorded: true },
      }).kind,
    ).toBe("none");
  });
});
