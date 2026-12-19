import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CardData } from "./board";

vi.mock("./actions", () => ({ generateInterviewPrep: async () => ({ ok: true }) }));
const { InterviewPrepSection } = await import("./interview-prep");

const plan = {
  likely_questions: [],
  focus: "Fictional focus.",
  verify: [],
  strengths_to_highlight: [],
  gaps_to_prepare: [],
  questions_to_ask: ["What does on-call look like?"],
  checklist: [],
  company_context: null,
};

describe("interview prep sheet with the owner's material (interview-story-bank D5)", () => {
  it("shows the suggested stories, the career answers, and the owner's questions apart from the plan's", () => {
    const card = {
      id: 1,
      offerId: 2,
      stage: "technical_interview",
      canPrepare: true,
      prep: {
        stage: "technical_interview",
        stageLabel: "Technical",
        createdAt: new Date(0).toISOString(),
        plan,
      },
      interview: {
        stories: [
          {
            title: "Migration under deadline",
            requirement: "Leads migrations",
            cv_line: "Led the move.",
          },
        ],
        stale: false,
        answers: [{ question: "Why now?", answer: "Fictional answer." }],
        questions: [
          "How do you ship?",
          "How do you decide what not to build?",
          "What makes the first 90 days a success?",
        ],
      },
    } as unknown as CardData;
    const html = renderToStaticMarkup(h(InterviewPrepSection, { card }));
    expect(html).toMatch(
      /Your stories for this offer[\s\S]*Migration under deadline[\s\S]*Leads migrations/,
    );
    expect(html).toMatch(/Your career answers[\s\S]*Why now\?/);
    expect(html).toMatch(/Your questions[\s\S]*How do you ship\?[\s\S]*first 90 days/);
    expect(html).toMatch(/Suggested for this offer[\s\S]*What does on-call look like\?/);
  });
});
