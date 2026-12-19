import { expect, test, type Page } from "@playwright/test";
import { openFold } from "./folds";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const prefsFile = join(tmpdir(), "job-radar-ui-test", "profile", "preferences.yaml");
let original = "";
test.beforeAll(() => {
  original = readFileSync(prefsFile, "utf8");
});

const form = (page: Page) => page.getByRole("form", { name: "Preferences" });
const weights = (page: Page) => form(page).getByRole("group", { name: "Score weights" });
test.afterAll(() => writeFileSync(prefsFile, original));

async function openScoring(page: Page) {
  await page.goto("/settings");
  const section = form(page).locator("details", {
    has: page.getByText("Scoring and research", { exact: true }),
  });
  if ((await section.getAttribute("open")) === null) await section.locator("summary").click();
}

async function offerScore(page: Page) {
  await page.goto("/offers?q=Keel");
  return page.getByTestId("offer-row").first();
}

test("changing a weight recomputes an offer's score", async ({ page }) => {
  await expect(await offerScore(page)).toContainText("73");
  await openScoring(page);
  await weights(page).getByLabel("Must-haves").fill("100");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText(/^Saved/).first()).toBeVisible();
  expect(readFileSync(prefsFile, "utf8")).toMatch(/critical: 100/);
  // (100 × 50 + 75 × 80) ÷ 175 = 62.9 → 63, with no scoring call.
  await expect(await offerScore(page)).toContainText("63");

  // Back to the default weight: the score returns to 73.
  await openScoring(page);
  await weights(page).getByLabel("Must-haves").fill("25");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText(/^Saved/).first()).toBeVisible();
  await expect(await offerScore(page)).toContainText("73");
});

test("all weights at 0 are refused and nothing is written", async ({ page }) => {
  const before = readFileSync(prefsFile, "utf8");
  await openScoring(page);
  for (const label of [
    "Must-haves",
    "Skills fit",
    "Seniority fit",
    "Transferable skills",
    "Domain knowledge",
    "Location fit",
    "Engagement fit",
    "Rate fit",
  ])
    await weights(page).getByLabel(label, { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(form(page).getByText("at least one weight must be above 0")).toBeVisible();
  expect(readFileSync(prefsFile, "utf8")).toBe(before);
});

test("What a recruiter will miss combines must-haves and CV gaps without repeats", async ({
  page,
}) => {
  await page.goto("/offers?q=Keel");
  await page.getByRole("link", { name: "Weighted Platform Engineer" }).click();
  await openFold(page, "why");
  const miss = page.getByTestId("recruiter-miss");
  const items = miss.getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText("Kubernetes in production");
  await expect(items.nth(0)).toContainText("Missing");
  await expect(items.nth(1)).toContainText("Terraform");
  await expect(items.nth(1)).toContainText("Not in the recommended CV");
  await page.getByText(/Must-haves \(1 of 2 met\)/).click();
  await expect(page.getByTestId("must-haves").getByRole("listitem")).toHaveCount(2);
  // New sub-scores next to skills and seniority.
  await expect(page.getByText("Transferable", { exact: true })).toBeVisible();
  await expect(page.getByText("Domain", { exact: true })).toBeVisible();
});

test("an offer with every must-have met says nothing obvious is missing", async ({ page }) => {
  await page.goto("/offers?q=Steady");
  await page.getByRole("link", { name: "Complete Match Engineer" }).click();
  await expect(page.getByTestId("recruiter-miss")).toContainText("Nothing obvious is missing.");
});

test("an older score says the must-haves are not checked yet", async ({ page }) => {
  await page.goto("/offers?q=Harbor");
  await page.getByRole("link", { name: "Relocation Staff Engineer" }).click();
  await expect(page.getByTestId("recruiter-miss")).toContainText("Not checked yet");
});

test("Metrics shows score calibration and must-have coverage", async ({ page }) => {
  await page.goto("/metrics");
  const calibration = page.getByTestId("calibration-section").getByTestId("calibration");
  await expect(calibration.getByRole("columnheader", { name: "80+" })).toBeVisible();
  await expect(calibration.getByRole("cell", { name: "All markets" })).toBeVisible();
  await expect(calibration.getByRole("cell", { name: "Current" }).first()).toBeVisible();
  await expect(calibration).toContainText("Below 15 applications these are anecdotes");
  const card = page.getByTestId("response-patterns");
  await card.locator("summary").click();
  await card.getByRole("tab", { name: "Critical requirements" }).click();
  await expect(
    card.getByRole("tabpanel").getByRole("columnheader", { name: "Critical requirements" }),
  ).toBeVisible();
});

test("What gets responses tabs do not overlap the table at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/metrics");
  const card = page.getByTestId("response-patterns");
  await card.locator("summary").click();
  const tabs = card.getByRole("tablist");
  await card.getByRole("tab", { name: "Critical requirements" }).click();
  const list = (await tabs.boundingBox())!;
  const panel = (await card.getByRole("tabpanel").boundingBox())!;
  expect(list.y + list.height).toBeLessThanOrEqual(panel.y);
});
