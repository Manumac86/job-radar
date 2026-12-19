import { expect, test, type Page } from "@playwright/test";
import { openFold } from "./folds";

// A-0072 and A-0073: importing an offer Job Radar already scored keeps its score and says so;
// the offer page rescores one offer. The worker runs in test mode (fake model, no network): its
// fake extraction always reads the same offer, so the first import may already find it.

const LINK = "https://jobs.example.invalid/rescore-solutions-engineer";
const TEXT = "A company is hiring a Solutions Engineer, remote in Europe, TypeScript. ".repeat(6);

async function importLink(page: Page) {
  await page.goto("/offers");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Offer link").fill(LINK);
  await dialog.getByRole("button", { name: /Paste the offer text instead/ }).click();
  await dialog.getByLabel("Offer text (optional)").fill(TEXT);
  await dialog.getByLabel("I already applied").uncheck();
  await dialog.getByRole("button", { name: "Add offer" }).click();
  await expect(page).toHaveURL(/\/offers\/\d+$/);
}

async function scoreCount(page: Page): Promise<number> {
  const history = page.locator(`details[data-fold="score-history"]`);
  if (!(await history.count())) return 1;
  await openFold(page, "score-history");
  return page.getByTestId("score-history").getByRole("listitem").count();
}

test("re-importing a scored offer keeps its score; Rescore scores it again", async ({ page }) => {
  await importLink(page);
  const offerUrl = page.url();
  // A new offer is being scored: the page refreshes itself until its score lands.
  await expect(page.getByTestId("fold-why")).toContainText(/Why \d+/, { timeout: 20_000 });
  const before = await scoreCount(page);

  // The same link again: already known and scored, so nothing is queued and it says so.
  await importLink(page);
  await expect(page.getByText("Already in Job Radar", { exact: true })).toBeVisible();
  await expect(page.getByText(/scoring it now/)).toHaveCount(0);
  await expect(page).toHaveURL(offerUrl);
  expect(await scoreCount(page)).toBe(before);

  // Rescore from the Why block: it waits, then one more score joins the history.
  await openFold(page, "why");
  await page.getByRole("button", { name: "Rescore" }).click();
  await expect(page.getByText("Queued for scoring").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Rescore" })).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => scoreCount(page)).toBe(before + 1);
});

test("a failed rescore says so next to the score it keeps; Rescore tries again", async ({
  page,
}) => {
  await page.goto("/offers?q=Rescore%20Failed%20Engineer");
  await page.getByRole("link", { name: "Rescore Failed Engineer" }).first().click();
  await expect(page).toHaveURL(/\/offers\/\d+(\?|$)/);

  // The card: the kept score, and why it may be out of date.
  const card = page.getByTestId("recruiter-view");
  await expect(card).toContainText("52");
  await expect(card.getByTestId("rescore-failed")).toContainText(
    "The last rescore failed: the model's answer did not match the score format. This is",
  );
  await expect(card.getByTestId("rescore-failed")).toContainText(/This is the score from \d/);

  // The Why block says the same above the kept score's reasons, and Rescore stays.
  await openFold(page, "why");
  const why = page.getByTestId("fold-why");
  await expect(why).toContainText("Why 52");
  await expect(why.getByTestId("rescore-failed")).toContainText("The last rescore failed");
  await why.getByRole("button", { name: "Rescore" }).click();
  await expect(page.getByText("Queued for scoring").first()).toBeVisible();

  // The new score lands (from the test-mode model, not 52) and the failure note goes.
  await expect(why).toContainText(/Why (?!52\b)\d+/, { timeout: 20_000 });
  await expect(page.getByTestId("rescore-failed")).toHaveCount(0);
});

test("an offer whose only scoring failed says Scoring failed, with no rescore note", async ({
  page,
}) => {
  await page.goto("/offers?q=Never%20Scored%20Engineer");
  await page.getByRole("link", { name: "Never Scored Engineer" }).first().click();
  await expect(page).toHaveURL(/\/offers\/\d+(\?|$)/);
  await expect(page.getByText("Scoring failed: Claude Code timed out").first()).toBeVisible();
  await openFold(page, "why");
  const why = page.getByTestId("fold-why");
  await expect(why).toContainText("Scoring failed: Claude Code timed out");
  await expect(why.getByRole("button", { name: "Rescore" })).toBeVisible();
  await expect(page.getByTestId("rescore-failed")).toHaveCount(0);
});
