import { expect, test } from "@playwright/test";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// cv-checks (A-0054) on the fictional example profile, with the test-mode model. Runs before
// cv-variants.spec.ts (alphabetical): the variant it adds is removed so later specs see none.
const cvsDir = join(tmpdir(), "job-radar-ui-test", "profile", "cvs");
test.afterAll(() => rmSync(cvsDir, { recursive: true, force: true }));
test.describe.configure({ mode: "serial" });

test("Check on the master CV lists bullets with no result, each with a question", async ({
  page,
}) => {
  await page.goto("/settings?tab=profile");
  const panel = page.getByTestId("cv-check-master");
  await panel.getByRole("button", { name: "Check the master CV" }).click();
  await expect(panel.getByRole("heading", { name: "No measurable result (3)" })).toBeVisible();
  await expect(panel).toContainText(
    "Owned the merchant dashboard (React, TypeScript, PostgreSQL) and its design system.",
  );
  // A bullet with a result ("cut page load time by half") is not listed.
  await expect(panel).not.toContainText("cut page load time by half");
  await expect(panel).toContainText(
    "Ask: Which result did this work have, and for how many people?",
  );
  await expect(panel.getByRole("heading", { name: "Contradictions (0)" })).toBeVisible();
  await expect(panel).toContainText(/Checked \d{2} \w{3} \d{4}/);
  await expect(panel.getByText("Out of date: check again")).toHaveCount(0);
});

test("a variant's check is kept and marked out of date after an edit", async ({ page }) => {
  await page.goto("/settings?tab=profile");
  const card = page.getByTestId("cv-variants");
  await card.getByRole("button", { name: "Add variant" }).click();
  const form = page.getByRole("form", { name: "CV variant" });
  await form.getByLabel("Name").fill("Frontend Lead");
  await form.getByLabel("Use for").fill("Frontend lead roles");
  await form
    .getByLabel("CV text (Markdown)")
    .fill(
      "## Experience\n### Contoso Payments — Frontend Lead\n- Owned the merchant dashboard and its design system.\n- Doubled self-serve sign-ups.",
    );
  await form.getByRole("button", { name: "Save variant" }).click();
  const panel = page.getByTestId("cv-check-frontend-lead");
  await panel.getByRole("button", { name: "Check Frontend Lead" }).click();
  await expect(panel.getByRole("heading", { name: "No measurable result (1)" })).toBeVisible();
  await expect(panel).toContainText("Owned the merchant dashboard and its design system.");
  // Contradictions show both quotes (in <q>, whose marks are CSS) and where the other side is.
  await expect(panel.getByRole("heading", { name: "Contradictions (1)" })).toBeVisible();
  await expect(panel).toContainText("Job title · Master CV");
  await expect(panel).toContainText("This CV: Frontend Lead");
  await expect(panel).toContainText("Master CV: Full-Stack Engineer");

  await card.getByRole("button", { name: "Edit Frontend Lead" }).click();
  await form
    .getByLabel("CV text (Markdown)")
    .fill("## Experience\n### Contoso Payments — Frontend Lead\n- Owned the merchant dashboard.");
  await form.getByRole("button", { name: "Save variant" }).click();
  await expect(panel.getByText("Out of date: check again")).toBeVisible();
  // The old result is still shown until the owner checks again.
  await expect(panel).toContainText("Owned the merchant dashboard and its design system.");

  await card.getByRole("button", { name: "Delete Frontend Lead" }).click();
  await page.getByRole("button", { name: "Delete variant" }).click();
  await expect(card.getByText("Frontend Lead")).toHaveCount(0);

  // A new variant with the same id starts with no check.
  await card.getByRole("button", { name: "Add variant" }).click();
  await form.getByLabel("Name").fill("Frontend Lead");
  await form.getByLabel("Use for").fill("Frontend lead roles");
  await form
    .getByLabel("CV text (Markdown)")
    .fill("## Experience\n### Contoso\n- Owned the dashboard.");
  await form.getByRole("button", { name: "Save variant" }).click();
  await expect(panel.getByRole("button", { name: "Check Frontend Lead" })).toBeVisible();
  await expect(panel).not.toContainText("Checked");
  await card.getByRole("button", { name: "Delete Frontend Lead" }).click();
  await page.getByRole("button", { name: "Delete variant" }).click();
  await expect(card.getByText("Frontend Lead")).toHaveCount(0);
});
