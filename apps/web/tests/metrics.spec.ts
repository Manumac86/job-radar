import { expect, test } from "@playwright/test";

// One Metrics page about replies (redesign D6, job-dashboard "Metrics dashboard").
test("Metrics opens on the reply figures, by contact first", async ({ page }) => {
  await page.goto("/metrics?period=all");
  const top = page.getByRole("group", { name: "Top figures" });
  for (const label of [
    "Reply rate",
    "Sent with a contact",
    "To offers not eligible",
    "Applications",
  ])
    await expect(top).toContainText(label);
  await expect(
    page.getByTestId("reply-by-contact").getByRole("columnheader", { name: "Contact" }),
  ).toBeVisible();
  await expect(page.getByTestId("funnel-by-market")).toContainText("Market");
  await expect(
    page.getByTestId("source-funnel").getByRole("columnheader", { name: "Median days" }),
  ).toBeVisible();
});

test("the period switch keeps the page and changes the window", async ({ page }) => {
  await page.goto("/metrics");
  await expect(page.getByText("Applications from the last 30 days.")).toBeVisible();
  await page.getByRole("tab", { name: "7 days" }).click();
  await expect(page).toHaveURL(/\/metrics\?period=7$/);
  await expect(page.getByText("Applications from the last 7 days.")).toBeVisible();
  await page.getByRole("tab", { name: "All" }).click();
  await expect(page).toHaveURL(/period=all/);
  await expect(page.getByText("All applications.")).toBeVisible();
});

test("a grouping under 15 applications says it is an anecdote", async ({ page }) => {
  await page.goto("/metrics?period=all");
  await expect(page.getByTestId("reply-by-contact").getByTestId("anecdote-note")).toHaveText(
    "Fewer than 15 applications: these figures are anecdotes, not patterns.",
  );
});

test("ingestion per day is on Sources, not on Metrics", async ({ page }) => {
  await page.goto("/sources");
  await expect(page.getByTestId("ingested-per-day")).toContainText("Offers ingested per day");
  await page.goto("/metrics");
  await expect(page.getByText("Offers ingested per day")).toHaveCount(0);
});

test("the source table keeps its All row", async ({ page }) => {
  await page.goto("/metrics?period=all");
  await expect(page.getByTestId("source-funnel-all")).toContainText("All");
});
