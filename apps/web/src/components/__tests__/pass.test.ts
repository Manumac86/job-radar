import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BigFigure } from "../big-figure";
import { Pass, PassActions, PassField, PassHeader, PassPrimary, PassSecondary } from "../pass";
import { Button } from "../ui/button";

const long = "A very long company name that keeps going ".repeat(6);

describe("Pass card slots (redesign D7)", () => {
  it("renders the four slots in order and lets long text wrap instead of overflowing", () => {
    const html = renderToStaticMarkup(
      h(
        Pass,
        null,
        h(PassHeader, { title: long, facts: long }),
        h(PassPrimary, null, h(PassField, { label: "Eligibility", children: long })),
        h(PassSecondary, null, h(PassField, { label: "Skills", children: "80" })),
        h(PassActions, null, "Apply"),
      ),
    );
    const order = ["pass-header", "pass-primary", "pass-secondary", "pass-actions"].map((s) =>
      html.indexOf(`data-slot="${s}"`),
    );
    expect(order.every((i, n) => i >= 0 && (n === 0 || i > order[n - 1]!))).toBe(true);
    // Long text breaks inside its slot, and the card cannot grow past its column.
    expect(html).toContain("break-words");
    expect(html).toContain("min-w-0 overflow-hidden");
  });

  it("stacks the verdicts on a phone and puts three side by side from sm up", () => {
    const html = renderToStaticMarkup(h(PassPrimary, null, "x"));
    expect(html).toContain("divide-y");
    expect(html).toContain("sm:grid-cols-3");
  });
});

describe("big figure and pill buttons (redesign D7)", () => {
  it("shows the label, value and trend of a top figure", () => {
    const html = renderToStaticMarkup(
      h(BigFigure, { label: "Reply rate", value: "18%", trend: long }),
    );
    expect(html).toContain("Reply rate");
    expect(html).toContain("18%");
    expect(html).toContain("break-words");
  });

  it("renders a pill button with its key cap, hidden from screen readers", () => {
    const html = renderToStaticMarkup(h(Button, { shortcut: "A" }, "Mark as applied"));
    expect(html).toContain("rounded-full");
    expect(html).toMatch(/<kbd aria-hidden="true"[^>]*>A<\/kbd>/);
  });

  it("keeps a single child for a button rendered as a link", () => {
    const html = renderToStaticMarkup(
      h(Button, { asChild: true, shortcut: "O" }, h("a", { href: "/x" }, "Open")),
    );
    expect(html).not.toContain("<kbd");
  });
});
