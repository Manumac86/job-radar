import { DEFAULT_WEEKLY_TARGETS, type WeekCounts } from "@job-radar/core/weekly";
import type { TodayQueue } from "@job-radar/db";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
  usePathname: () => "/",
}));
vi.mock("../_dashboard/weekly-actions", () => ({ adjustWeekly: async () => ({ ok: true }) }));
vi.mock("@/lib/profile", () => ({ usingExampleProfile: () => false }));

const { TodayFirstRun, TodayView } = await import("./today-view");

const empty: TodayQueue = {
  people: { decision_maker: [], recruiter: [], peer: [] },
  followUps: [],
  companies: [],
  offersToReview: { count: 0, atTargets: 0 },
  interviews: [],
  waiting: 0,
  due: 0,
};
const counts = (c: Partial<WeekCounts> = {}): WeekCounts => ({
  companies: 0,
  applications: 0,
  applicationsWithContact: 0,
  recruiters: 0,
  decision_makers: 0,
  peers: 0,
  follow_ups: 0,
  posts: 0,
  comments: 0,
  ...c,
});
const render = (
  q: TodayQueue,
  c: WeekCounts,
  more: Partial<Parameters<typeof TodayView>[0]> = {},
) =>
  renderToStaticMarkup(
    h(TodayView, {
      q,
      counts: c,
      targets: DEFAULT_WEEKLY_TARGETS,
      possible: 60,
      capacity: null,
      committed: 0,
      missing: 0,
      usageLine: "LLM today: 0/300 scoring",
      example: false,
      engagements: [],
      ...more,
    }),
  );
const step = {
  key: "step:1",
  label: "Northwind",
  detail: "Send the thank-you note · due 2026-12-17",
  href: "/offers/1",
};
const rowOrder = (html: string) =>
  [...html.matchAll(/data-testid="today-row-([a-z_]+)"/g)].map((m) => m[1]);

describe("Today (redesign group 6)", () => {
  it("plan rows with what is due: follow-ups 4 / 10 with the due step, offers to review 3, the interview", () => {
    const html = render(
      {
        ...empty,
        followUps: [
          {
            key: "step:1",
            label: "Northwind",
            detail: "Send the thank-you note · due 2026-12-17",
            href: "/offers/1",
          },
        ],
        offersToReview: { count: 3, atTargets: 2 },
        interviews: [
          {
            key: "interview:1",
            offerId: 2,
            company: "Tailspin",
            title: "Fictional Engineer",
            type: "technical",
            at: new Date("2026-12-18T15:00:00Z"),
            prep: "ready",
          },
        ],
        due: 4,
      },
      counts({ follow_ups: 4 }),
    );
    expect(html).toContain("4 things due.");
    expect(html).toMatch(
      /today-row-follow_ups[\s\S]*4 \/ 10[\s\S]*Northwind[\s\S]*Send the thank-you note/,
    );
    expect(html).toMatch(/today-offers-count[^>]*>3 offers/);
    expect(html).toMatch(/upcoming-interviews[\s\S]*Tailspin[\s\S]*prep ready/);
    // Offers to review follow the plan rows.
    expect(rowOrder(html).at(-1)).toBe("offers");
  });

  it("lists the outreach rows first when they are behind the week's pace", () => {
    const order = rowOrder(render(empty, counts({ applications: 9, recruiters: 2 })));
    expect(order.indexOf("recruiters")).toBeLessThan(order.indexOf("applications"));
    expect(order.indexOf("decision_makers")).toBeLessThan(order.indexOf("applications"));
    expect(order.indexOf("peers")).toBeLessThan(order.indexOf("applications"));
  });

  it("shows the weekly plan's watch item at the top", () => {
    const html = render(empty, counts({ applications: 16 }));
    expect(html).toContain('data-testid="today-watch"');
    expect(html.indexOf("today-watch")).toBeLessThan(html.indexOf("today-plan"));
    expect(html).toContain("16 applications, no outreach this week");
  });

  it("says when nothing is due, with what waits on others and a link to Offers", () => {
    const html = render({ ...empty, waiting: 6 }, counts());
    expect(html).toContain("Nothing due right now.");
    expect(html).toMatch(
      /today-empty[\s\S]*Nothing due today; 6 applications wait on a reply[\s\S]*href="\/offers"/,
    );
  });

  it("explains how to enable a source on the first run", () => {
    const html = renderToStaticMarkup(h(TodayFirstRun, { example: false }));
    expect(html).toContain("No offers yet");
    expect(html).toContain('href="/sources"');
  });
});

describe("Today, review follow-ups (redesign group 6)", () => {
  it("a row hidden by a target of 0 still shows when something in it is due", () => {
    const html = render({ ...empty, followUps: [step], due: 1 }, counts(), {
      targets: { ...DEFAULT_WEEKLY_TARGETS, follow_ups: 0 },
    });
    expect(html).toMatch(/today-row-follow_ups[\s\S]*no target[\s\S]*Northwind/);
  });

  it("lays the rows out with the default targets when preferences do not load", () => {
    const html = render({ ...empty, followUps: [step], due: 1 }, counts(), { targets: null });
    expect(html).toMatch(/today-row-follow_ups[\s\S]*0 \/ 10[\s\S]*Northwind/);
  });

  it("over capacity: the bar shows the hours over the week, with the warning", () => {
    const html = render(empty, counts(), {
      capacity: { committed: 46, capacity: 40, over: true },
      committed: 46,
      engagements: [
        {
          company: "Contoso",
          title: "Fictional Contract",
          weeklyHours: 46,
          rateMinor: 9000,
          currency: "EUR",
          ratePeriod: "hour",
        },
      ],
    });
    expect(html).toContain('data-testid="capacity-warning"');
    expect(html).toContain("6 h over the week");
    expect(html).toMatch(/today-engagements[\s\S]*Contoso: 46 h\/week · 90 EUR\/[\s\S]*hour/);
  });
});
