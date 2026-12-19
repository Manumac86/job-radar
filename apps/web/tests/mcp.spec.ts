import { expect, test } from "@playwright/test";
import { openFold } from "./folds";

test("a note added from Claude Desktop says so on the timeline", async ({ page }) => {
  await page.goto("/offers?q=Steady");
  await page.getByRole("link", { name: "Complete Match Engineer" }).click();
  await openFold(page, "timeline");
  const note = page
    .getByRole("listitem")
    .filter({ hasText: "Strong match for the platform team." });
  await expect(note).toContainText("via Claude Desktop");
});

test("Settings shows the Claude Desktop configuration and copies it", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/settings?tab=general");
  const card = page.getByTestId("claude-desktop");
  const config = card.getByLabel("Claude Desktop configuration");
  await expect(config).toContainText('"job-radar"');
  await expect(config).toContainText('"@job-radar/worker"');
  await expect(config).not.toContainText("secrets");
  await card.getByRole("button", { name: "Copy configuration" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied).mcpServers["job-radar"].args).toContain("mcp");
});
