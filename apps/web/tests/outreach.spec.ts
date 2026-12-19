import { expect, test } from "@playwright/test";

// company-people-outreach: people per company from pasted text, the contact log and outreach
// drafts. Fictional people only; the worker runs in test mode with a fake model.
test.describe.configure({ mode: "serial" });

async function openCompany(page: import("@playwright/test").Page, name: string) {
  await page.goto("/companies?market=remote_home");
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

test("pasted people are previewed with kinds, known ones matched, and counted per company", async ({
  page,
}) => {
  await openCompany(page, "Aimco 05");
  const paste = async (text: string) => {
    await page.getByRole("button", { name: "Add people" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("People", { exact: true }).fill(text);
    await dialog.getByRole("button", { name: "Preview" }).click();
    return dialog;
  };
  let dialog = await paste("John Doe — Technical Recruiter");
  await dialog.getByRole("button", { name: "Add 1 new" }).click();
  await expect(page.getByText("1 person added").first()).toBeVisible();

  dialog = await paste(
    "Jane Roe — VP Engineering\nJohn Doe — Technical Recruiter\nAna Diaz — Senior Engineer",
  );
  const preview = dialog.getByTestId("people-preview");
  await expect(preview).toContainText("John Doe");
  await expect(preview).toContainText("already here");
  await expect(dialog.getByLabel("Kind for Jane Roe")).toHaveValue("decision_maker");
  await expect(dialog.getByLabel("Kind for Ana Diaz")).toHaveValue("peer");
  await dialog.getByRole("button", { name: "Add 2 new" }).click();
  await expect(page.getByText("2 people added").first()).toBeVisible();

  await expect(page.getByTestId("people-decision_maker")).toContainText("Jane Roe");
  await expect(page.getByTestId("people-recruiter")).toContainText("John Doe");
  await expect(page.getByTestId("people-peer")).toContainText("Ana Diaz");

  await page.goto("/companies?market=remote_home");
  const row = page.getByTestId("company-row").filter({ hasText: "Aimco 05" });
  await expect(row.getByTestId("kind-counts")).toHaveText("1 DM · 1 R · 1 peers");
});

test("a logged contact shows on the company and on the person", async ({ page }) => {
  await openCompany(page, "Aimco 05");
  const form = page.getByRole("form", { name: "Log a contact" });
  await form.getByLabel("Person").selectOption({ label: "Jane Roe" });
  await form.getByLabel("Channel").selectOption("linkedin");
  await form.getByLabel("What happened").selectOption("first_message");
  await form.getByRole("button", { name: "Log contact" }).click();
  await expect(page.getByText("Contact logged").first()).toBeVisible();
  const entries = page.getByTestId("contact-entries");
  await expect(entries).toContainText("First message · Jane Roe · LinkedIn");

  await page.goto("/people?q=Jane%20Roe");
  await expect(page.getByTestId("person-log").first()).toContainText("First message · LinkedIn");
});

test("an outreach draft says [NAME] and is copied with the person's first name", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openCompany(page, "Aimco 05");
  const outreach = page.getByTestId("outreach-drafts");
  await outreach.getByLabel("Draft a message for").selectOption("decision_maker");
  await outreach.getByRole("button", { name: "Draft", exact: true }).click();
  const draft = outreach.getByTestId("outreach-draft").first();
  await expect(draft).toContainText("Decision maker");
  await expect(draft.getByTestId("outreach-note")).toContainText("Hi [NAME],");

  await draft.getByLabel("Copy for").selectOption({ label: "Jane Roe" });
  await draft.getByRole("button", { name: "Copy note" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^Hi Jane,/);
  expect(copied).not.toContain("[NAME]");

  await draft.getByLabel("Change it").fill("warmer");
  await draft.getByRole("button", { name: "Regenerate" }).click();
  await expect(outreach.getByTestId("outreach-draft").first()).toContainText("v2");
});

test("the preview can be edited and rows dropped; a contact is logged without reloading", async ({
  page,
}) => {
  await openCompany(page, "Aimco 06");
  await page.getByRole("button", { name: "Add people" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("People", { exact: true })
    .fill("Rae Moss\nCTO\nKit Lane\nTechnical Recruiter");
  await dialog.getByRole("button", { name: "Preview" }).click();
  await expect(dialog.getByLabel("Kind for Rae Moss")).toHaveValue("decision_maker");
  await dialog.getByLabel("Role for Rae Moss").fill("CTO and Co-founder");
  await dialog.getByLabel("Add Kit Lane").uncheck();
  await dialog.getByRole("button", { name: "Add 1 new" }).click();
  await expect(page.getByText("1 person added").first()).toBeVisible();
  await expect(page.getByTestId("people-decision_maker")).toContainText(
    "Rae Moss · CTO and Co-founder",
  );
  await expect(page.getByTestId("company-people")).not.toContainText("Kit Lane");

  // No reload: the person added a moment ago can be picked and logged.
  const form = page.getByRole("form", { name: "Log a contact" });
  await expect(form.getByLabel("Person")).toHaveValue(/\d+/);
  await form.getByRole("button", { name: "Log contact" }).click();
  await expect(page.getByTestId("contact-entries")).toContainText("First message · Rae Moss");
});

test("a referral request on an offer is about that offer", async ({ page }) => {
  await page.goto("/offers?q=Keel");
  await page.getByRole("link", { name: "Weighted Platform Engineer" }).click();
  const section = page.getByTestId("outreach-drafts");
  await expect(section.getByLabel("Draft a message for")).toHaveValue("referral");
  await section.getByRole("button", { name: "Draft", exact: true }).click();
  await expect(section.getByTestId("outreach-draft").first()).toContainText("Referral request");
});

test("a long name stays inside the Person field of the contact log", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 });
  await openCompany(page, "Aimco 07");
  await page.getByRole("button", { name: "Add people" }).click();
  const dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("People", { exact: true })
    .fill(
      "Maximiliana-Josefina Longnamer-Wordsworth-Fitzgerald\nChief Technology Officer and Co-founder",
    );
  await dialog.getByRole("button", { name: "Preview" }).click();
  await dialog.getByRole("button", { name: /^Add \d+ new$/ }).click();
  await expect(page.getByText(/person added|people added/).first()).toBeVisible();

  const form = page.getByRole("form", { name: "Log a contact" });
  await form
    .getByLabel("Person")
    .selectOption({ label: "Maximiliana-Josefina Longnamer-Wordsworth-Fitzgerald" });
  const person = await form.getByLabel("Person").boundingBox();
  const date = await form.getByLabel("Date").boundingBox();
  expect(person && date).toBeTruthy();
  expect(person!.x + person!.width).toBeLessThanOrEqual(date!.x);
});
