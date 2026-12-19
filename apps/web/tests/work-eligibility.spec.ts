import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const prefsFile = join(tmpdir(), "job-radar-ui-test", "profile", "preferences.yaml");
let original = "";
test.beforeAll(() => {
  original = readFileSync(prefsFile, "utf8");
});
test.afterEach(() => writeFileSync(prefsFile, original));

const form = (page: Page) => page.getByRole("form", { name: "Preferences" });

async function openSection(page: Page, title: string) {
  const section = form(page).locator("details", { has: page.getByText(title, { exact: true }) });
  if ((await section.getAttribute("open")) === null) await section.locator("summary").click();
  return section;
}

async function saveAndReadYaml(page: Page) {
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText(/^Saved/).first()).toBeVisible();
  await page.goto("/settings?tab=preferences&view=yaml");
  return readFileSync(prefsFile, "utf8");
}

test("the likely-not-eligible penalty is edited in Scoring and research", async ({ page }) => {
  await page.goto("/settings");
  await openSection(page, "Scoring and research");
  await form(page).getByLabel("Likely not eligible penalty").fill("35");
  const text = await saveAndReadYaml(page);
  expect(text).toMatch(/likely_ineligible_penalty: 35/);
  // The comment above the field is kept.
  expect(text).toContain("# Points taken from offers located only");
});

test("the apply review level is edited in Scoring and research", async ({ page }) => {
  await page.goto("/settings");
  await openSection(page, "Scoring and research");
  await form(page).getByLabel("Apply review below").fill("55");
  const text = await saveAndReadYaml(page);
  expect(text).toMatch(/apply_review_below: 55/);
  expect(text).toContain('# Below this score, "Mark as applied"');
});

test("right to work and sponsorship openness are edited in About you", async ({ page }) => {
  await page.goto("/settings");
  await openSection(page, "About you");
  const rtw = form(page).getByRole("group", { name: "Right to work" });
  await expect(rtw.getByRole("checkbox", { name: "EU/EEA" })).toBeChecked();
  await expect(rtw.getByRole("checkbox", { name: "UK" })).not.toBeChecked();
  await rtw.getByRole("checkbox", { name: "Switzerland" }).check();
  await form(page)
    .getByRole("switch", { name: "Open to relocation with visa sponsorship" })
    .click();
  const text = await saveAndReadYaml(page);
  expect(text).toMatch(/work_authorization:\s*\[EU\/EEA, Switzerland\]/);
  expect(text).toMatch(/open_to_sponsorship: true/);
  // Comments in the file are kept.
  expect(text).toContain("# true: offers that sponsor a visa or support relocation are not capped");
  expect(text).toContain("# Job Radar — example preferences");
});

/** Contrast ratio of an element's text against the nearest opaque background behind it. */
async function contrast(page: Page, testId: string, within: Locator) {
  return within.getByTestId(testId).evaluate((el) => {
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
    };
    let bg: number[] = [];
    for (let n: Element | null = el; n; n = n.parentElement) {
      const c = rgb(getComputedStyle(n).backgroundColor);
      if (c.length === 3 || (c.length === 4 && c[3]! > 0.9)) {
        bg = c.slice(0, 3);
        break;
      }
    }
    if (!bg.length) bg = [255, 255, 255];
    const [a, b] = [lum(rgb(getComputedStyle(el).color).slice(0, 3)), lum(bg)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`offer detail shows Not eligible with the quote (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/offers?ineligible=1&q=Albion");
    await page.getByRole("link", { name: "UK Platform Engineer" }).click();
    const line = page.getByTestId("eligibility");
    await expect(line.getByTestId("eligibility-badge")).toHaveText("Not eligible");
    await expect(line).toContainText("Capped at 30: it requires a right to work you do not have.");
    await expect(line.getByRole("list", { name: "From the offer" })).toHaveText(
      "You must have the right to work in the UK.",
    );
    expect(await contrast(page, "eligibility-badge", line)).toBeGreaterThanOrEqual(4.5);
  });

  test(`offer detail shows Sponsorship available with the quote (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/offers?q=Harbor");
    await page.getByRole("link", { name: "Relocation Staff Engineer" }).click();
    const line = page.getByTestId("eligibility");
    await expect(line.getByTestId("eligibility-badge")).toHaveText("Sponsorship available");
    await expect(line).toContainText("Visa sponsorship available for this role.");
    expect(await contrast(page, "eligibility-badge", line)).toBeGreaterThanOrEqual(4.5);
  });
}

test("an offer scored before eligibility says it is not checked yet", async ({ page }) => {
  await page.goto("/offers?q=Oldcorp");
  await page.getByRole("link", { name: "Legacy Scored Engineer" }).click();
  await expect(page.getByTestId("eligibility")).toContainText("Eligibility not checked yet");
});

test("the offers list hides not eligible offers until Show not eligible", async ({ page }) => {
  await page.goto("/offers?q=Fictional");
  const rows = page.getByTestId("offer-row");
  await expect(rows.filter({ hasText: "Relocation Staff Engineer" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "UK Platform Engineer" })).toHaveCount(0);
  await expect(rows.filter({ hasText: "Bay Area Product Engineer" })).toHaveCount(0);
  await expect(page.getByText(/match these filters \(2 not eligible hidden\)\./)).toBeVisible();

  await page.getByLabel("Show not eligible").click();
  await expect(page).toHaveURL(/ineligible=1/);
  const uk = rows.filter({ hasText: "UK Platform Engineer" });
  await expect(uk.getByTestId("eligibility-badge")).toHaveText("Not eligible");
  await expect(
    rows.filter({ hasText: "Bay Area Product Engineer" }).getByTestId("eligibility-badge"),
  ).toHaveText("Likely not eligible");
});

test("the Eligibility filter lists only sponsorship offers", async ({ page }) => {
  await page.goto("/offers?q=Fictional");
  await page.getByTestId("filter-eligibility").click();
  await page.getByRole("option", { name: "Sponsorship available" }).click();
  await expect(page).toHaveURL(/eligibility=sponsorship_available/);
  const rows = page.getByTestId("offer-row");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Relocation Staff Engineer");
});

test("the list with eligibility fits at 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/offers?q=Fictional&ineligible=1");
  const list = page.getByRole("list", { name: "Offers" });
  await expect(list.getByTestId("eligibility-badge").first()).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(page.getByLabel("Show not eligible")).toBeVisible();
});

test("What gets responses groups by market and by eligibility", async ({ page }) => {
  await page.goto("/metrics");
  const card = page.getByTestId("response-patterns");
  await card.locator("summary").click();
  await card.getByRole("tab", { name: "Market" }).click();
  const market = card.getByRole("tabpanel");
  await expect(market.getByRole("columnheader", { name: "Market" })).toBeVisible();
  await expect(market.getByRole("row", { name: /Rest of Europe/ })).toBeVisible();
  await card.getByRole("tab", { name: "Eligibility" }).click();
  const eligibility = card.getByRole("tabpanel");
  await expect(eligibility.getByRole("columnheader", { name: "Eligibility" })).toBeVisible();
  await expect(eligibility.getByRole("row", { name: /^Eligible/ })).toBeVisible();
});

// Last: it rescores the fictional offer scored before eligibility existed.
test("Rescore for eligibility queues the offers scored before it, with the count", async ({
  page,
}) => {
  await page.goto("/settings?tab=status");
  await page.getByRole("button", { name: "Rescore for eligibility" }).click();
  // Only the fictional offer scored before eligibility existed (tests/seed.ts).
  await expect(
    page.getByText(
      "1 offer queued for an eligibility check: 0 with an application first, then 1 open.",
      { exact: false },
    ),
  ).toBeVisible();
});
