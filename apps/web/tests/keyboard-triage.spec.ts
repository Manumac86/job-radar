import { expect, test } from "@playwright/test";

// Keyboard triage (redesign D4, job-dashboard "Keyboard triage").
test("dismiss with D then a number, and the next offer is selected", async ({ page }) => {
  await page.goto("/offers?view=triage&q=Fictional");
  const rows = page.getByTestId("triage-row");
  const first = (await rows.nth(0).locator("span.font-medium").textContent())!.trim();
  const second = (await rows.nth(1).locator("span.font-medium").textContent())!.trim();
  const card = page.getByTestId("decision-card");
  await expect(card).toContainText(first);
  await page.keyboard.press("d");
  await expect(page.getByRole("dialog")).toContainText("Dismiss offer");
  await page.keyboard.press("1");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card).toContainText(second);
  await expect(page.getByTestId("triage-row").first()).toContainText(second);

  // Left as found: the first offer is restored.
  await page.goto(`/offers?triage=dismissed&q=${encodeURIComponent(first)}`);
  await page.getByRole("link", { name: first }).first().click();
  await expect(page.getByTestId("dismiss-reason")).toContainText("Salary too low");
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByTestId("triage-state")).toHaveText("New");
});

test("typing in the search runs no shortcut", async ({ page }) => {
  await page.goto("/offers?view=triage&q=Fictional");
  const search = page.getByLabel("Search offers");
  await search.focus();
  await search.pressSequentially("data");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(search).toHaveValue(/data/);
});

test("J on the detail opens the next offer of the list it came from", async ({ page }) => {
  await page.goto("/offers");
  const links = page.getByTestId("offer-row").getByRole("link");
  const hrefs = await links.evaluateAll((a) => a.map((l) => l.getAttribute("href")!));
  const unique = [...new Set(hrefs.filter((h) => /^\/offers\/\d+/.test(h)))];
  expect(unique.length).toBeGreaterThan(3);
  await page.goto(unique[2]!);
  await page.keyboard.press("j");
  await expect(page).toHaveURL(new RegExp(`${unique[3]!.split("?")[0]}(\\?|$)`));
  await page.keyboard.press("k");
  await expect(page).toHaveURL(new RegExp(`${unique[2]!.split("?")[0]}(\\?|$)`));
});

test("? lists the keys and Escape closes the panel; buttons show their keys", async ({ page }) => {
  await page.goto("/offers?view=triage&q=Fictional");
  await expect(
    page.getByTestId("decision-card").getByRole("button", { name: /Dismiss/ }),
  ).toContainText("D");
  await page.keyboard.press("?");
  const help = page.getByTestId("keys-help");
  await expect(help).toContainText("Dismiss; then a number picks the reason");
  await page.keyboard.press("Escape");
  await expect(help).toHaveCount(0);
});

test("Enter on a focused link keeps its own action in the triage view", async ({ page }) => {
  await page.goto("/offers?view=triage&q=Fictional");
  const table = page.getByRole("link", { name: "Table view" });
  await table.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/offers\?(?!.*view=triage)/);
  await expect(page.getByTestId("offer-row").first()).toBeVisible();
});

test("Enter with nothing focused opens the selected offer", async ({ page }) => {
  await page.goto("/offers?view=triage&q=Fictional");
  const title = (await page
    .getByTestId("decision-card")
    .getByRole("heading")
    .first()
    .textContent())!.trim();
  await page.locator("body").click({ position: { x: 5, y: 300 } });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
});
