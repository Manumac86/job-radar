import { expect, test } from "@playwright/test";
import { openFold } from "./folds";

// Snooze an offer until a day (redesign D5). The offer is unsnoozed at the end: other specs
// read it.
test("snooze for 3 days hides the offer from the list until unsnoozed", async ({ page }) => {
  await page.goto("/offers?q=Tailspin");
  await page.getByRole("link", { name: "Fractional CTO" }).click();
  await page.getByRole("button", { name: "Snooze" }).click();
  await page.getByRole("button", { name: "In 3 days" }).click();
  await expect(
    page.locator("[data-sonner-toast]").filter({ hasText: /^Snoozed until / }),
  ).toBeVisible();
  await openFold(page, "timeline");
  await expect(page.getByTestId("timeline")).toContainText("Snoozed until");
  // The state is kept.
  await expect(page.getByTestId("triage-state")).toHaveText("New");

  await page.goto("/offers?q=Tailspin");
  await expect(page.getByRole("link", { name: "Fractional CTO" })).toHaveCount(0);
  const note = page.getByTestId("snoozed-note");
  await expect(note).toHaveText("1 snoozed");
  await note.getByRole("link").click();
  await expect(page).toHaveURL(/snoozed=1/);
  await page.getByRole("link", { name: "Fractional CTO" }).click();

  await page.getByRole("button", { name: "Unsnooze" }).click();
  await expect(page.getByText("Back in the offers to review").first()).toBeVisible();
  await page.goto("/offers?q=Tailspin");
  await expect(page.getByRole("link", { name: "Fractional CTO" })).toBeVisible();
});
