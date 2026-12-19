import { expect, test, type Page } from "@playwright/test";

// Today (redesign group 6): the home is the weekly plan with what is due beside each row; the
// rail counts what is due; "Start session" walks the items in order. The states the shared seed
// cannot reach (first run, nothing due, outreach behind) are render-tested in _today.
const rail = (page: Page) => page.locator('[data-sidebar="sidebar"]').first();

test("Today shows the plan rows, offers to review after them, and the rail counts what is due", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today", level: 1 })).toBeVisible();
  const plan = page.getByTestId("today-plan");
  await expect(plan.getByTestId("today-row-applications")).toContainText("/ 10");
  await expect(plan.getByTestId("today-row-follow_ups")).toContainText("/ 10");
  // Offers to review has no target and comes after the plan rows.
  const rows = await plan
    .locator("tbody tr")
    .evaluateAll((trs) => trs.map((tr) => tr.getAttribute("data-testid")));
  expect(rows.at(-1)).toBe("today-row-offers");
  const description = await page
    .getByText(/things? due\.$|Nothing due right now\./)
    .first()
    .textContent();
  const due = Number(/^(\d+)/.exec(description ?? "")?.[1] ?? 0);
  // The rail badge next to Today carries the same number.
  if (due)
    await expect(rail(page).getByLabel(`${due} due`, { exact: true })).toHaveText(String(due));
  await expect(page.getByRole("heading", { name: "Interviews in the next 7 days" })).toBeVisible();
  await expect(page.getByTestId("today-waiting")).toContainText("without a reply");
});

test("Triage opens the offers to review", async ({ page }) => {
  await page.goto("/");
  const row = page.getByTestId("today-row-offers");
  const triage = row.getByRole("link", { name: /^Triage \d+/ });
  test.skip((await triage.count()) === 0, "no offer to review in the seed");
  await triage.click();
  await expect(page).toHaveURL(/\/offers\?view=triage/);
});

test("Start session walks the due items and ends back on Today", async ({ page }) => {
  await page.goto("/");
  const start = page.getByRole("button", { name: "Start session" });
  test.skip((await start.count()) === 0, "nothing due in the seed");
  await start.click();
  const bar = page.getByTestId("session-bar");
  await expect(bar).toContainText(/Session · 1 of \d+/);
  const total = Number(/of (\d+)/.exec((await bar.textContent()) ?? "")?.[1] ?? 1);
  if (total > 1) {
    // Next moves to the second item, in Today's order (two people at one company share its page).
    const first = await bar.textContent();
    await bar.getByRole("button", { name: "Next" }).click();
    await expect(bar).toContainText("Session · 2 of");
    expect(await bar.textContent()).not.toBe(first);
  }
  await bar.getByRole("button", { name: "End session" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("session-bar")).toHaveCount(0);
});

test("a person due at a target company is listed in their row and opens their company", async ({
  page,
}) => {
  // A decision maker at a target company, never contacted, is due (Aimco 07: no other spec uses it).
  await page.goto("/companies?market=remote_home");
  await page.getByRole("link", { name: "Aimco 07", exact: true }).click();
  await expect(page).toHaveURL(/\/companies\/\d+$/);
  const companyUrl = page.url();
  await page.getByRole("button", { name: "Add people" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("People", { exact: true }).fill("Una Fictional — CTO");
  await dialog.getByRole("button", { name: "Preview" }).click();
  await dialog.getByRole("button", { name: "Add 1 new" }).click();
  await expect(page.getByText("1 person added").first()).toBeVisible();

  await page.goto("/");
  const row = page.getByTestId("today-row-decision_makers");
  await expect(row).toContainText("Una Fictional");
  await expect(row).toContainText("not contacted yet");
  await row.getByRole("link", { name: "Una Fictional" }).click();
  await expect(page).toHaveURL(companyUrl);
});
