import { expect, test } from "@playwright/test";

// Gate 5 follow-up: in test mode a source run never reaches the network. Every board the Ashby
// source reads answers with the test-mode fake's three fictional roles; a real board would give
// its own count or an HTTP error.
test("a source run in test mode fetches through the fake, not the network", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/sources");
  const card = page.getByTestId("source-ashby");
  await card.getByRole("button", { name: "Run now" }).click();
  await expect(card).toContainText(/found [1-9]\d*/, { timeout: 15_000 });
  await card.getByText(/Run log/).click();
  const log = card.getByTestId("run-log");
  await expect(log).toContainText(": 3 open roles");
  await expect(log).not.toContainText("HTTP");
  const counts = (await log.innerText()).match(/: (\d+) open roles/g) ?? [];
  expect(counts.length).toBeGreaterThan(0);
  expect(new Set(counts)).toEqual(new Set([": 3 open roles"]));

  // A-0059: the one fictional board whose roles pass the pre-filter brings new offers that are
  // then scored, like any source (gate 5 follow-up).
  await expect(log).toContainText("Scored Fictional: 3 open roles");
  await expect(async () => {
    await page.goto("/offers?q=Scored%20Fictional");
    const rows = page.getByTestId("offer-row");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText("84");
  }).toPass({ timeout: 45_000 });
});
