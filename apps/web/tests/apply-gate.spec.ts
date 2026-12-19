import { expect, test, type Page } from "@playwright/test";

// Mark as applied with the recruiter view, the contact and the reason (apply-with-context).
// Serial: the later tests read the application the second test records.
test.describe.configure({ mode: "serial" });
const dialog = (page: Page) => page.getByRole("dialog");
const confirm = (page: Page) => dialog(page).getByRole("button", { name: "Confirm applied" });

test("a not-eligible offer shows the recruiter view with its quote and asks why", async ({
  page,
}) => {
  await page.goto("/offers?ineligible=1&q=UK%20Platform");
  await page.getByRole("link", { name: "UK Platform Engineer" }).click();
  await page.getByRole("button", { name: "Mark as applied" }).click();
  const review = page.getByTestId("apply-review");
  await expect(review).toContainText("Not eligible");
  await expect(review).toContainText("right to work in the UK");
  // Nothing is pre-chosen: the contact and the reason are real answers.
  await expect(confirm(page)).toBeDisabled();
  await dialog(page).getByRole("radio", { name: "None" }).check();
  await expect(page.getByTestId("apply-problem")).toHaveText("Choose why you apply anyway");
  await expect(confirm(page)).toBeDisabled();
  await dialog(page).getByRole("radio", { name: "Referral" }).last().check();
  await expect(confirm(page)).toBeEnabled();
  // Left without applying: other specs use this offer.
  await page.keyboard.press("Escape");
});

test("a low-score offer is applied with a deliberate bet and records it", async ({ page }) => {
  await page.goto("/offers?q=Wager");
  await page.getByRole("link", { name: "Long Shot Engineer" }).click();
  await page.getByRole("button", { name: "Mark as applied" }).click();
  const review = page.getByTestId("apply-review");
  await expect(review).toContainText("Score 55, below your review level of 65");
  await expect(review.getByRole("list", { name: "What a recruiter will miss" })).toContainText(
    "Rust in production",
  );
  await dialog(page)
    .getByRole("group", { name: "Contact" })
    .getByRole("radio", { name: "Recruiter contacted" })
    .check();
  await dialog(page)
    .getByRole("group", { name: "Why apply anyway?" })
    .getByRole("radio", { name: "Deliberate bet" })
    .check();
  await confirm(page).click();
  await expect(page.getByTestId("application-stage")).toHaveText("Applied");

  // The application keeps the contact and the reason (task 2.3).
  await page.goto("/pipeline");
  await page.getByText("Wagerline").first().click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("radio", { name: "Recruiter contacted" })).toBeChecked();
  await expect(sheet.getByTestId("apply-reason")).toHaveText("Why applied anyway: Deliberate bet");

  // The contact can be changed later, and the timeline notes it.
  await sheet.getByRole("radio", { name: "Referral" }).check();
  await sheet.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Details saved").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/offers?applied=1&q=Wager");
  await page.getByRole("link", { name: "Long Shot Engineer" }).click();
  await expect(page.getByTestId("timeline")).toContainText("Contact changed to Referral");
});

test("a good, eligible fit asks only for the contact", async ({ page }) => {
  await page.goto("/offers?q=Steady");
  await page.getByRole("link", { name: "Complete Match Engineer" }).click();
  await page.getByRole("button", { name: "Mark as applied" }).click();
  await expect(page.getByTestId("apply-review")).toHaveCount(0);
  await expect(dialog(page).getByRole("group", { name: "Why apply anyway?" })).toHaveCount(0);
  await expect(page.getByTestId("apply-problem")).toHaveText("Choose the contact you made");
  await page.keyboard.press("Escape");
});

test("an application without details is marked, filtered and filled in one step", async ({
  page,
}) => {
  // The seeded Contoso application was recorded without a contact, like one from mail or the
  // portal.
  await page.goto("/");
  const count = page.getByTestId("missing-details-count");
  await expect(count).toContainText(/\d+ applications? missing details/);
  await count.getByRole("link").click();
  await expect(page).toHaveURL(/\/pipeline\?missing=1/);
  const card = page.getByText("Contoso").first();
  await expect(card).toBeVisible();
  await expect(page.getByTestId("missing-details").first()).toBeVisible();
  await card.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Missing details" })).toBeVisible();
  await sheet.getByRole("radio", { name: "Hiring manager contacted" }).check();
  await sheet.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Details saved").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/pipeline?missing=1");
  await expect(page.getByText("Contoso")).toHaveCount(0);
});

test("What gets responses groups by contact and by reason for applying", async ({ page }) => {
  await page.goto("/metrics");
  await page.getByTestId("response-patterns").locator("summary").click();
  await page.getByRole("tab", { name: "Contact" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Referral");
  await page.getByRole("tab", { name: "Reason for applying" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Deliberate bet");
});
