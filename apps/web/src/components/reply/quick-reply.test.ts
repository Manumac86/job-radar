import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuickReply } from "./quick-reply";

describe("quick reply panel (pay-and-quick-reply, CV answer)", () => {
  it("names the recommended CV variant to attach, and uses it in the reply", () => {
    const html = renderToStaticMarkup(
      h(QuickReply, {
        pay: {},
        facts: {},
        cvVariant: "Tech Lead",
        contract: false,
        employeeScenario: "remote_home",
        language: "en",
      }),
    );
    expect(html).toMatch(/quick-reply-attach[^>]*>Attach: <span[^>]*>Tech Lead</);
  });
});
