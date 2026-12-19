import { expect, test } from "@playwright/test";
import { openFold } from "./folds";

test("source metadata: a long company URL is a wrapping link, labels are readable", async ({
  page,
}) => {
  await page.goto("/offers");
  await page.getByRole("link", { name: "Contract AI Engineer" }).click();
  await openFold(page, "details");
  const details = page.getByTestId("offer-details");
  await expect(details.getByText("Imported via")).toBeVisible();
  await expect(details.getByText("Seniority level")).toBeVisible();
  const link = details.getByRole("link", {
    name: "es.linkedin.com/company/northwind-consulting-and-engineering-services",
  });
  await expect(link).toHaveAttribute(
    "href",
    "https://es.linkedin.com/company/northwind-consulting-and-engineering-services",
  );
  // The link stays inside the card instead of running into the next column.
  const card = await details.boundingBox();
  const box = await link.boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(card!.x + card!.width);
});

test("'Mark as applied' creates an application with the sent draft", async ({ page }) => {
  await page.goto("/offers");
  await page.getByRole("link", { name: "Contract AI Engineer" }).click();
  await expect(page.getByRole("heading", { name: "Contract AI Engineer" })).toBeVisible();
  await expect(page.getByTestId("draft-message")).toContainText("Hello Northwind");
  for (const action of [
    "Copy draft",
    "Open offer page",
    "Shortlist",
    "Dismiss",
    "Mark as applied",
  ]) {
    await expect(
      page.getByRole("button", { name: action }).or(page.getByRole("link", { name: action })),
    ).toBeVisible();
  }

  // Sourced reasons and draft claims (cited-generated-text 4.1).
  const reasons = page.getByTestId("score-reasons");
  await expect(reasons).toContainText("Offer: “Agentic RAG, TypeScript and Next.js”");
  await expect(reasons).toContainText("Your CV: “RAG, LLM integration, evaluations”");
  await expect(reasons).toContainText("The team size is not stated. No source");
  const claims = page.getByTestId("draft-claims");
  await expect(claims).toContainText("Your CV: “RAG, LLM integration, evaluations”");
  await expect(claims).toContainText("Managed a team of 25 Not found in your CV");

  await page.getByRole("button", { name: "Mark as applied" }).click();
  await expect(page.getByRole("dialog")).toContainText("Job Radar never submits anything");
  // The contact has no default (apply-with-context D1).
  await expect(page.getByRole("button", { name: "Confirm applied" })).toBeDisabled();
  await page.getByRole("dialog").getByRole("radio", { name: "None" }).check();
  await page.getByRole("button", { name: "Confirm applied" }).click();

  await expect(page.getByTestId("application-stage")).toHaveText("Applied");
  await expect(page.getByTestId("timeline")).toContainText("Marked as applied (sent draft #1)");
  await expect(page.getByRole("button", { name: "Applied" })).toBeDisabled();
});

test("shortlist, dismiss with reasons, restore", async ({ page }) => {
  await page.goto("/offers");
  await page.getByRole("link", { name: "RAG Consultant" }).click();
  await page.getByRole("button", { name: "Shortlist" }).click();
  await expect(page.getByTestId("triage-state")).toHaveText("Shortlisted");
  await page.getByRole("button", { name: "Dismiss" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Duplicate or already seen" }).click();
  await expect(dialog.getByLabel("Learn from this")).not.toBeChecked();
  await dialog.getByRole("button", { name: "Duplicate or already seen" }).click();
  await dialog.getByRole("button", { name: "Seniority" }).click();
  await expect(dialog.getByLabel("Learn from this")).toBeChecked();
  await dialog.getByLabel("Note (optional)").fill("Budget too low");
  await dialog.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByTestId("triage-state")).toHaveText("Dismissed");
  await expect(page.getByTestId("dismiss-reason")).toHaveText(
    "Dismissed: Seniority — Budget too low",
  );
  await expect(page.getByTestId("timeline")).toContainText(
    "Marked dismissed: Seniority — Budget too low",
  );
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByTestId("triage-state")).toHaveText("New");
});

test("a score without reasons shows its rationale alone, as before", async ({ page }) => {
  await page.goto("/offers?q=Fabrikam");
  await page.getByRole("link", { name: "RAG Consultant" }).click();
  // The folded "Why" line carries the rationale; opened, the rationale stands alone.
  await expect(page.getByTestId("fold-why").locator("summary")).toContainText(
    "Seeded rationale for RAG Consultant.",
  );
  await openFold(page, "why");
  await expect(page.getByTestId("score-reasons")).toHaveCount(0);
});

test("the decision card answers the four questions at the top", async ({ page }) => {
  await page.goto("/offers?q=Keel");
  await page.getByRole("link", { name: "Weighted Platform Engineer" }).click();
  const card = page.getByTestId("decision-card");
  await expect(card.getByTestId("eligibility-badge")).toHaveText("Eligible");
  await expect(card.getByTestId("recruiter-view")).toContainText("73");
  await expect(card.getByTestId("recruiter-view")).toContainText("1/2 must-haves");
  await expect(card.getByTestId("card-misses")).toContainText("Kubernetes in production");
  // The same list as under Why: the CV variant gap not already a must-have is on the card too,
  // and "Kubernetes" (repeating the must-have) is not listed twice (A-0071).
  const misses = card.getByTestId("card-misses").getByRole("listitem");
  await expect(misses).toHaveCount(2);
  await expect(misses.nth(1)).toHaveText(/Terraform\s*not in the recommended CV/);
  await expect(card.getByTestId("next-action")).toContainText("Next:");
  // Generated text is one folded line below the card.
  await expect(page.getByTestId("fold-why")).not.toHaveAttribute("open");
  await expect(page.getByTestId("fold-description")).not.toHaveAttribute("open");
});

test("an opened block stays open on the next offer, on this device", async ({ page }) => {
  await page.goto("/offers?applied=1&q=Northwind");
  await page.getByRole("link", { name: "Contract AI Engineer" }).click();
  await openFold(page, "draft");
  await expect(page.getByTestId("draft-message")).toBeVisible();
  await page.goto("/offers?q=Keel");
  await page.getByRole("link", { name: "Weighted Platform Engineer" }).click();
  await expect(page.getByTestId("fold-draft")).toHaveAttribute("open", "");
});

test("hiding a company is inside Dismiss, with the count and Undo", async ({ page }) => {
  await page.goto("/offers?ineligible=1&q=Golden");
  await page.getByRole("link", { name: "Bay Area Product Engineer" }).click();
  await expect(page.getByRole("button", { name: "Hide company" })).toHaveCount(0);
  await page.getByRole("button", { name: "Dismiss" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByRole("radio", { name: "Company or sector" })
    .or(dialog.getByRole("button", { name: "Company or sector" }))
    .click();
  await dialog.getByText("Hide all offers from Golden Fictional").click();
  await dialog.getByRole("button", { name: "Dismiss" }).click();
  const toast = page
    .locator("[data-sonner-toast]")
    .filter({ hasText: "from Golden Fictional hidden" });
  await expect(toast).toContainText("1 offer from Golden Fictional hidden");
  await toast.getByRole("button", { name: "Undo" }).click();
  // Undo brings back as many offers as the toast counted, the dismissed one included.
  await expect(page.getByText("1 offer from Golden Fictional back").first()).toBeVisible();
  await expect(page.getByTestId("triage-state")).toHaveText("New");
});
