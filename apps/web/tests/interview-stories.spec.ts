import { expect, test } from "@playwright/test";
import { openFold } from "./folds";

// interview-story-bank: the owner's stories and answers in Settings → Interview, suggested per
// offer with the requirement and a CV line from the CV. The worker's fake model picks stories.
test.describe.configure({ mode: "serial" });

test("a story and a career answer are saved in Settings", async ({ page }) => {
  await page.goto("/settings?tab=interview");
  const panel = page.getByTestId("interview-panel");
  await panel.getByRole("button", { name: "Add story" }).click();
  const story = panel.getByTestId("story").last();
  await story.getByLabel("Title").fill("Fictional platform cutover");
  await story.getByLabel("Pressure or deadline").check();
  await story.getByLabel("Leading change").check();
  for (const f of ["Situation", "Task", "Action", "Result"])
    await story.getByLabel(f, { exact: true }).fill(`Fictional ${f.toLowerCase()}.`);
  await expect(story).toContainText("Not linked to the CV");
  await panel.getByRole("button", { name: "Add career answer" }).click();
  const answer = panel.getByTestId("career-answer").last();
  await answer.getByLabel("Question").fill("Why move back to hands-on work?");
  await answer.getByLabel("Answer").fill("Fictional answer about building.");
  await answer.getByLabel("Show for").selectOption("ic");
  await panel.getByLabel("Questions to ask").fill("How does the team ship?");
  await panel.getByRole("button", { name: "Save interview material" }).click();
  await expect(page.getByText("Interview material saved").first()).toBeVisible();

  const before = await page.getByTestId("story").count();
  await page.reload();
  // The example profile ships its own stories; the new one is kept with them.
  await expect(page.getByTestId("story")).toHaveCount(before);
  const titles = await page
    .getByTestId("story")
    .getByLabel("Title")
    .evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  expect(titles).toContain("Fictional platform cutover");
  await expect(page.getByLabel("Questions to ask")).toHaveValue(/How does the team ship\?/);
});

test("an offer suggests stories with their requirement, and the IC career answer", async ({
  page,
}) => {
  await page.goto("/offers?q=Keel");
  await page.getByRole("link", { name: "Weighted Platform Engineer" }).click();
  await openFold(page, "stories");
  const section = page.getByTestId("stories-for-offer");
  await section.getByRole("button", { name: "Suggest", exact: true }).click();
  const suggested = section.getByTestId("suggested-story");
  await expect(suggested.first()).toContainText("Leads a migration under a deadline");
  await expect(suggested.first().getByTestId("story-cv-line")).toContainText("CV:");
  await expect(section.getByTestId("career-answers")).toContainText(
    "Why move back to hands-on work?",
  );
});

test("editing a story makes the offer's suggestions out of date", async ({ page }) => {
  await page.goto("/settings?tab=interview");
  const story = page.getByTestId("story").first();
  await story.getByLabel("Result", { exact: true }).fill("A different fictional result.");
  await page.getByRole("button", { name: "Save interview material" }).click();
  await expect(page.getByText("Interview material saved").first()).toBeVisible();

  await page.goto("/offers?q=Keel");
  await page.getByRole("link", { name: "Weighted Platform Engineer" }).click();
  await openFold(page, "stories");
  const section = page.getByTestId("stories-for-offer");
  await expect(section.getByTestId("stories-stale")).toBeVisible();
  await expect(section.getByRole("button", { name: "Suggest again" })).toBeVisible();
});
