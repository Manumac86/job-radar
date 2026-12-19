import { expect, test } from "@playwright/test";

// Target companies (target-companies). The UI seed has 60 fictional targets, 30/20/10.
test.describe.configure({ mode: "serial" });

test("the list holds the 60 companies split by market, with the UK warning", async ({ page }) => {
  await page.goto("/companies");
  const tabs = page.getByTestId("market-tabs");
  await expect(tabs.getByRole("link", { name: /^All 60$/ })).toBeVisible();
  await expect(tabs.getByRole("link", { name: /^Remote from Portugal 30$/ })).toBeVisible();
  await expect(tabs.getByRole("link", { name: /^UK \(sponsorship only\) 20$/ })).toBeVisible();
  await expect(tabs.getByRole("link", { name: /^Switzerland 10$/ })).toBeVisible();
  await tabs.getByRole("link", { name: /^UK/ }).click();
  await expect(page).toHaveURL(/market=uk/);
  await expect(page.getByTestId("company-row")).toHaveCount(20);
  const warned = page.getByTestId("company-row").filter({ hasText: "UK needs sponsorship" });
  await expect(warned).toHaveCount(1);
  await expect(warned).toContainText("Aimco 31");
});

test("unset hiring facts read to confirm; a change is saved with evidence and history", async ({
  page,
}) => {
  await page.goto("/companies?market=switzerland");
  await page.getByRole("link", { name: "Aimco 51" }).click();
  const form = page.getByRole("form", { name: "Company" });
  await expect(form.getByLabel("Visa sponsorship")).toHaveValue("");
  await expect(form.getByLabel("Visa sponsorship").locator("option:checked")).toHaveText(
    "to confirm",
  );
  await form.getByLabel("How it hires there").selectOption("eor");
  await form.getByLabel("Evidence: hiringRoute").fill("https://aimco.example/faq");
  await form.getByLabel("Fit (1 to 5)").fill("4");
  await form.getByRole("button", { name: "Save company" }).click();
  await expect(page.getByText("Saved").first()).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("company-history")).toContainText("hiringRoute: to confirm → eor");
  await expect(page.getByTestId("company-summary")).toContainText("fit 4/5");
  await expect(form.getByLabel("Evidence: hiringRoute")).toHaveValue("https://aimco.example/faq");
});

test("pasting a list adds the new ones, makes known ones targets and never duplicates", async ({
  page,
}) => {
  await page.goto("/companies");
  await page.getByRole("button", { name: "Add companies" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Companies", { exact: true })
    .fill(
      "Brightfield Labs\thttps://brightfield.example\nAimco 01\nKeel Fictional\nQuillstone, quillstone.example",
    );
  await dialog.getByLabel("Market for these companies").selectOption("switzerland");
  await dialog.getByRole("button", { name: "Preview" }).click();
  const preview = dialog.getByTestId("paste-preview");
  // Aimco 01 is already a target; Keel Fictional is known from an offer only.
  await expect(preview).toContainText("Aimco 01: already a target");
  await expect(preview).toContainText("Keel Fictional: in Job Radar, becomes a target");
  await dialog.getByRole("button", { name: "Add 3" }).click();
  await expect(page.getByText("2 added, 1 already known, now a target").first()).toBeVisible();
  await expect(
    page.getByTestId("market-tabs").getByRole("link", { name: /^All 63$/ }),
  ).toBeVisible();
  // The market chosen in the paste applies to the new companies and the known one.
  await expect(
    page.getByTestId("market-tabs").getByRole("link", { name: /^Switzerland 13$/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Quillstone" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Keel Fictional" })).toBeVisible();
});

test("merging moves the offers and the offer links to its company", async ({ page }) => {
  // Harbor Fictional has an offer in the UI seed (its name stays on the offer); Quillstone has none.
  await page.goto("/companies");
  await page.getByRole("link", { name: "Quillstone" }).click();
  await page
    .getByLabel("Merge another company into Quillstone")
    .selectOption({ label: "Harbor Fictional" });
  await page.getByRole("button", { name: "Merge" }).click();
  await expect(page.getByRole("dialog")).toContainText("1 offer and 0 people move to Quillstone");
  await page.getByRole("dialog").getByRole("button", { name: "Merge" }).click();
  await expect(page.getByText("Harbor Fictional merged").first()).toBeVisible();
  await expect(page.getByTestId("company-offers")).toContainText("Relocation Staff Engineer");
  await page.getByRole("link", { name: "Relocation Staff Engineer" }).click();
  await expect(page.getByTestId("company-link")).toHaveAttribute("href", /\/companies\/\d+/);
});
