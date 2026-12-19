import { expect, test, type Page } from "@playwright/test";

// linkedin-post-leads (A-0064): Offers → Import → "From a post", with the test-mode model and
// fictional posts. Job Radar never opens the post link.
async function openPostTab(page: Page) {
  await page.goto("/offers");
  await page.getByRole("button", { name: "Import", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Import offers" });
  await dialog.getByRole("tab", { name: "From a post" }).click();
  return dialog;
}

test("a post naming two roles: both saved as offers, with the post as description", async ({
  page,
}) => {
  const linkedin: string[] = [];
  page.on("request", (r) => {
    if (/linkedin\.com/i.test(r.url())) linkedin.push(r.url());
  });
  const dialog = await openPostTab(page);
  await dialog
    .getByLabel("Post text")
    .fill(
      "Brightwater is hiring a Senior AI Engineer and a Product Designer, remote in Europe. Apply at https://jobs.brightwater.example/ai",
    );
  await dialog
    .getByLabel(/Post link/)
    .fill("https://www.linkedin.com/posts/someone_hiring-activity-7000000000000000001");
  await dialog.getByRole("button", { name: "Read the post" }).click();
  const preview = page.getByRole("form", { name: "Hiring post preview" });
  await expect(preview.getByRole("textbox", { name: "Company" })).toHaveValue("Brightwater");
  await expect(preview.getByTestId("post-company-match")).toHaveText("Brightwater: new");
  await expect(preview.getByTestId("post-role")).toHaveCount(2);
  await expect(preview.getByLabel("Role 1 title")).toHaveValue("Senior AI Engineer");
  await expect(preview.getByLabel("Role 2 title")).toHaveValue("Product Designer");
  // Only the role with an application link offers "Add from its link".
  await expect(
    preview.getByRole("combobox", { name: "What to do with Senior AI Engineer" }),
  ).toContainText("Add from its link");
  await expect(
    preview.getByRole("combobox", { name: "What to do with Product Designer" }),
  ).not.toContainText("Add from its link");
  await preview.getByLabel("Add the company as a target").uncheck();
  await preview.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("2 offers added").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Brightwater", level: 1 })).toBeVisible();
  await expect(page.getByTestId("company-summary")).toHaveText("Not a target");
  await expect(page.getByTestId("company-history")).toContainText("Hiring post");

  await page.goto("/offers?q=Brightwater");
  await expect(page.getByRole("link", { name: "Senior AI Engineer" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Product Designer" }).first()).toBeVisible();
  expect(linkedin).toEqual([]);
});

test("a post with no role: the company becomes a researching target with the post", async ({
  page,
}) => {
  const dialog = await openPostTab(page);
  await dialog
    .getByLabel("Post text")
    .fill("We are growing the Lakeshore engineering team this quarter, reach out");
  await dialog.getByRole("button", { name: "Read the post" }).click();
  const preview = page.getByRole("form", { name: "Hiring post preview" });
  await expect(preview.getByRole("textbox", { name: "Company" })).toHaveValue("Lakeshore");
  await expect(preview.getByText("The post names no role.")).toBeVisible();
  const target = preview.getByLabel("Add the company as a target");
  await expect(target).toBeChecked();
  await expect(target).toBeDisabled();
  await expect(preview.getByText("Required when no role is added as an offer.")).toBeVisible();
  await preview.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Lakeshore", level: 1 })).toBeVisible();
  await expect(page.getByTestId("company-summary")).toContainText("Researching");
  const history = page.getByTestId("company-history");
  await expect(history).toContainText("Hiring post");
  await history.getByText("Show the post").click();
  await expect(history).toContainText("We are growing the Lakeshore engineering team");
});

test("a role Job Radar already has is shown as known in the preview", async ({ page }) => {
  const dialog = await openPostTab(page);
  await dialog.getByLabel("Post text").fill("Woodgrove is hiring a Head of Platform.");
  await dialog.getByRole("button", { name: "Read the post" }).click();
  const preview = page.getByRole("form", { name: "Hiring post preview" });
  await expect(preview.getByTestId("post-company-match")).toContainText("Woodgrove: in Job Radar");
  await expect(preview.getByTestId("post-role")).toContainText(
    "Already in Job Radar: saving reuses it",
  );
  await preview.getByRole("button", { name: "Back" }).click();
  await expect(dialog.getByLabel("Post text")).toHaveValue(
    "Woodgrove is hiring a Head of Platform.",
  );
});
