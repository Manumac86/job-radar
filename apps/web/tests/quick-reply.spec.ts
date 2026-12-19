import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { openFold } from "./folds";

// pay-and-quick-reply: pay ranges in Settings (never a single figure) and the quick reply,
// filled in the browser from the fictional example profile. No model and nothing sent.
test.describe.configure({ mode: "serial" });
const prefsFile = join(tmpdir(), "job-radar-ui-test", "profile", "preferences.yaml");
let original = "";
test.beforeAll(() => {
  original = readFileSync(prefsFile, "utf8");
});
test.afterAll(() => writeFileSync(prefsFile, original));

test("a pay range is saved, and a single figure is refused", async ({ page }) => {
  await page.goto("/settings");
  const form = page.getByRole("form", { name: "Preferences" });
  const details = form.locator("details", {
    has: page.getByText("Pay and quick reply", { exact: true }),
  });
  if ((await details.getAttribute("open")) === null) await details.locator("summary").click();
  const ranges = details.getByTestId("pay-ranges");
  await ranges.locator("#pay-remote_home-min").fill("60000");
  await ranges.locator("#pay-remote_home-max").fill("60000");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(details).toContainText("Give a range: the minimum must be lower than the maximum");
  expect(readFileSync(prefsFile, "utf8")).not.toMatch(/min: 60000/);

  await ranges.locator("#pay-remote_home-max").fill("75000");
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText(/^Saved/).first()).toBeVisible();
  expect(readFileSync(prefsFile, "utf8")).toMatch(/remote_home:[\s\S]*60000[\s\S]*75000/);
});

test("the standalone quick reply fills and copies the answers, with no request", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/quick-reply");
  const posts: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") posts.push(r.url());
  });
  const reply = page.getByTestId("quick-reply");
  await reply.getByLabel("Phone").check();
  await reply.getByLabel("LinkedIn").check();
  const text = reply.getByTestId("quick-reply-text");
  await expect(text).toHaveValue(/I'm based in Lisbon, Portugal \(UTC\+0\), remote\./);
  await expect(text).toHaveValue(/€60,000 to €75,000 gross a year/);
  await expect(text).toHaveValue(/You can reach me on \+351 900 000 000\./);
  await reply.getByLabel("Role").selectOption("contract");
  await expect(text).toHaveValue(/My day rate is €450 to €600\./);
  await reply.getByLabel("Language").selectOption("es");
  await expect(text).toHaveValue(/^Hola \[NAME\]/);
  await reply.getByRole("button", { name: "Copy reply" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/Mi tarifa diaria es de 450/);
  // Filled in the browser: no server action, no worker call, no model.
  expect(posts).toEqual([]);
});

test("an offer's quick reply starts from its scenario and recommended CV", async ({ page }) => {
  await page.goto("/offers?q=Keel");
  await page.getByRole("link", { name: "Weighted Platform Engineer" }).click();
  await openFold(page, "quick-reply");
  const reply = page.getByTestId("quick-reply");
  await expect(reply.getByLabel("Pay scenario")).toHaveValue("remote_home");
  await reply.getByLabel("CV").check();
  await expect(reply.getByTestId("quick-reply-text")).toHaveValue(/I'll send my CV/);
});
