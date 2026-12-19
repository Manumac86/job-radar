import { expect, test } from "@playwright/test";

// fresh-offer-alert (A-0052), fictional data from tests/seed.ts.
test("a fresh-offer alert is labelled Fresh offer in the notification center", async ({ page }) => {
  await page.goto("/notifications");
  const item = page
    .getByTestId("notifications")
    .locator("li")
    .filter({ hasText: "Fresh offer 72: Applied AI Engineer at Contoso Fictional" });
  await expect(item).toBeVisible();
  await expect(item.getByText("Fresh offer", { exact: true })).toBeVisible();
  await expect(item).toContainText("Posted 20 h ago");
});

test("the time from posting to applying says how many used the first-seen date", async ({
  page,
}) => {
  await page.goto("/metrics?period=all");
  const card = page.getByTestId("response-patterns");
  await card.locator("summary").click();
  await card.getByRole("tab", { name: "Applied after posting" }).click();
  await expect(card.getByTestId("pattern-note")).toHaveText(
    /^\d+ of \d+ by first-seen date \(posting date unknown\)$/,
  );
});
