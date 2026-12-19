import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

// weekly-plan (on Metrics since redesign group 6): this week's targets against what was done, counted from records, with the
// manual post and comment counters and the six previous weeks.
test.describe.configure({ mode: "serial" });
const prefsFile = join(tmpdir(), "job-radar-ui-test", "profile", "preferences.yaml");
let original = "";
test.beforeAll(() => {
  original = readFileSync(prefsFile, "utf8");
});
test.afterAll(() => writeFileSync(prefsFile, original));

test("the dashboard shows this week against the default targets, with six earlier weeks", async ({
  page,
}) => {
  await page.goto("/metrics");
  const plan = page.getByTestId("weekly-plan");
  await expect(plan.getByRole("heading", { name: "This week" })).toBeVisible();
  await expect(plan.getByTestId("weekly-companies").getByTestId("weekly-done")).toHaveText(/\/15$/);
  await expect(plan.getByTestId("weekly-recruiters").getByTestId("weekly-done")).toHaveText(
    /\/10$/,
  );
  await expect(plan.getByTestId("weekly-peers").getByTestId("weekly-done")).toHaveText(/\/5$/);
  // Six earlier weeks plus the target and done columns.
  await expect(plan.locator("thead th")).toHaveCount(9);
});

test("a comment added by hand stays after a reload and never goes below zero", async ({ page }) => {
  await page.goto("/metrics");
  const row = page.getByTestId("weekly-comments");
  const done = row.getByTestId("weekly-done");
  const before = Number((await done.textContent())?.split("/")[0]);
  await row.getByRole("button", { name: "One more comment" }).click();
  await expect(done).toHaveText(`${before + 1}/15`);
  await page.reload();
  await expect(done).toHaveText(`${before + 1}/15`);
  for (let i = 0; i <= before + 1; i++) {
    await row.getByRole("button", { name: "One comment fewer" }).click();
    await expect(done).toHaveText(`${Math.max(0, before - i)}/15`);
  }
  await expect(done).toHaveText("0/15");
});

test("a target edited in Settings shows on the plan, and 0 hides its row", async ({ page }) => {
  await page.goto("/settings");
  const form = page.getByRole("form", { name: "Preferences" });
  const details = form.locator("details", { has: page.getByText("Weekly plan", { exact: true }) });
  if ((await details.getAttribute("open")) === null) await details.locator("summary").click();
  await details.getByLabel("Applications", { exact: true }).fill("6");
  await details.getByLabel("Posts", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText(/^Saved/).first()).toBeVisible();
  expect(readFileSync(prefsFile, "utf8")).toMatch(/applications: 6/);

  await page.goto("/metrics");
  const plan = page.getByTestId("weekly-plan");
  await expect(plan.getByTestId("weekly-applications").getByTestId("weekly-done")).toHaveText(
    /\/6$/,
  );
  await expect(plan.getByTestId("weekly-posts")).toHaveCount(0);
});
