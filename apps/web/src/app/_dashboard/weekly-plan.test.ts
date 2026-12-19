import { DEFAULT_WEEKLY_TARGETS, weekOf, type WeekCounts } from "@job-radar/core/weekly";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./weekly-actions", () => ({ adjustWeekly: async () => ({ ok: true }) }));
vi.mock("@/lib/db", () => ({ db: () => null }));

const { WeeklyPlanView } = await import("./weekly-plan");

const counts = (applications: number, peers: number): WeekCounts => ({
  companies: 4,
  applications,
  applicationsWithContact: 0,
  recruiters: 0,
  decision_makers: 0,
  peers,
  follow_ups: 1,
  posts: 0,
  comments: 2,
});
const week = weekOf(new Date("2026-12-16T11:00:00Z"), "Europe/Madrid");
const render = (c: WeekCounts) =>
  renderToStaticMarkup(
    h(WeeklyPlanView, { targets: DEFAULT_WEEKLY_TARGETS, week, counts: c, history: [] }),
  );

describe("weekly plan panel (weekly-plan watch item)", () => {
  it("shows the watch item when applications run far ahead with no outreach", () => {
    const html = render(counts(16, 0));
    expect(html).toContain('data-testid="weekly-watch"');
    expect(html).toContain("16 applications, no outreach this week");
    expect(html).toContain("16/10");
  });

  it("shows no watch item once outreach has started", () => {
    expect(render(counts(16, 1))).not.toContain('data-testid="weekly-watch"');
  });
});

describe("weekly plan conversations (conversations-and-reposts)", () => {
  it("shows this week's conversations with no target", () => {
    const html = renderToStaticMarkup(
      h(WeeklyPlanView, {
        targets: DEFAULT_WEEKLY_TARGETS,
        week,
        counts: counts(3, 0),
        conversations: 2,
        history: [],
      }),
    );
    expect(html).toMatch(
      /weekly-conversations[\s\S]*Conversations with a human[\s\S]*>2<[\s\S]*no target/,
    );
  });
});
