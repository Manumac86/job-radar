import { expect, test } from "@playwright/test";

// ats-target-companies: the board of a company is set from its careers link, polled from the
// company list, and checked on demand. The worker runs in test mode, where boards are fake.
test.describe.configure({ mode: "serial" });

test("a careers link fills the board; Check board shows the open roles or the error", async ({
  page,
}) => {
  await page.goto("/companies?market=remote_home");
  await page.getByRole("link", { name: "Aimco 12" }).click();
  const status = page.getByTestId("board-status");
  await expect(status).toContainText("Not polled: no supported board");

  const form = page.getByRole("form", { name: "Company" });
  await form.getByLabel("Careers page").fill("https://apply.workable.com/aimco-twelve/");
  await expect(form.getByLabel("ATS", { exact: true })).toHaveValue("workable");
  await expect(form.getByLabel("ATS board slug")).toHaveValue("aimco-twelve");
  await expect(form.getByLabel("Read this board on every ATS run")).toBeChecked();
  await form.getByRole("button", { name: "Save company" }).click();
  await expect(page.getByText("Saved").first()).toBeVisible();

  await expect(status).toContainText("Workable · aimco-twelve");
  await expect(status).toContainText("Not read yet.");
  // The Workable source is off in the test data: the page says runs will not read it.
  await expect(page.getByTestId("board-source-off")).toBeVisible();
  await status.getByRole("button", { name: "Check board" }).click();
  await expect(page.getByText("3 open roles on the board").first()).toBeVisible();
  await expect(status).toContainText(/Board read (just now|1 minute ago) · 3 open roles/);

  // A slug set by hand is kept, and a board that does not answer shows its error.
  await form.getByLabel("ATS board slug").fill("gone-twelve");
  await form.getByLabel("Read this board on every ATS run").uncheck();
  await form.getByRole("button", { name: "Save company" }).click();
  await expect(page.getByText("Saved").first()).toBeVisible();
  await expect(status).toContainText("not read on runs");
  await status.getByRole("button", { name: "Check board" }).click();
  await expect(status).toContainText("failed:");
  await expect(status).toContainText("404");
});

test("Settings points to the company list instead of companies.yaml", async ({ page }) => {
  await page.goto("/settings?tab=sources");
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("link", { name: "Companies" })).toBeVisible();
  await expect(panel.getByText("companies.yaml")).toHaveCount(0);
});
