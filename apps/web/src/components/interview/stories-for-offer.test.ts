import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./story-actions", () => ({ requestStories: async () => ({ ok: true, message: "" }) }));
vi.mock("@/lib/profile", () => ({ profileDir: () => "/nonexistent" }));
const { StoriesForOffer, storiesSummary } = await import("./stories-for-offer");

describe("stories on an offer with an empty bank (interview-story-bank)", () => {
  it("says to add stories in Settings and offers no Suggest button", () => {
    const bank = { stories: [], careerAnswers: [], questions: [] };
    const data = { bank, stale: false, made: false, items: [], answers: [] };
    const html = renderToStaticMarkup(h(StoriesForOffer, { offerId: 1, data }));
    expect(html).toContain("Add stories in");
    expect(html).toContain('href="/settings?tab=interview"');
    expect(html).not.toContain("Suggest");
    expect(storiesSummary(data)).toBe("Add stories in Settings to get suggestions");
  });
});
