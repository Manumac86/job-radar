import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Kbd } from "../kbd";
import { Button } from "../ui/button";
import { Tabs, TabsList, TabsTrigger } from "../ui/tabs";

// Redesign group 8: neutral disabled primaries and text at 4.5:1 (impeccable detect).
describe("control styles (redesign group 8)", () => {
  it("a disabled primary button turns neutral, at full opacity", () => {
    const html = renderToStaticMarkup(h(Button, { disabled: true }, "Save"));
    expect(html).toContain("disabled:bg-muted");
    expect(html).toContain("disabled:text-muted-foreground");
    expect(html).toContain("disabled:opacity-100");
    expect(html).not.toMatch(/disabled:opacity-50(?![0-9])/);
  });

  it("other disabled buttons keep the 50% opacity", () => {
    const html = renderToStaticMarkup(h(Button, { disabled: true, variant: "outline" }, "Skip"));
    expect(html).toContain("disabled:opacity-50");
    expect(html).not.toContain("disabled:bg-muted");
  });

  it("key caps are drawn at full opacity, and inactive tabs use the muted ink", () => {
    expect(renderToStaticMarkup(h(Kbd, null, "S"))).not.toContain("opacity-80");
    const tabs = renderToStaticMarkup(
      h(Tabs, { defaultValue: "a" }, h(TabsList, null, h(TabsTrigger, { value: "b" }, "B"))),
    );
    expect(tabs).toContain("text-muted-foreground");
    expect(tabs).not.toContain("text-foreground/60");
  });
});
