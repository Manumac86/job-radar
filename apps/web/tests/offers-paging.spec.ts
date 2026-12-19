import { expect, test } from "@playwright/test";

// Offers come ten to a page in both views. The table fills the window below the header and scrolls
// inside its own box, down and sideways; in the triage view J and K cross to the next or previous page.

test("the table shows ten offers a page in a box of fixed height that scrolls sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/offers");
  const rows = page.getByTestId("offer-row");
  await expect(rows).toHaveCount(10);
  const pager = page.getByText(/^Page 1 of (\d+)$/);
  await expect(pager).toBeVisible();
  const pages = Number(/of (\d+)/.exec((await pager.innerText()) ?? "")![1]);
  expect(pages).toBeGreaterThan(1);

  const box = page.locator('[data-slot="table-container"]').first();
  const height = (await box.boundingBox())!.height;

  // The table fills the window below the header: the page itself never scrolls vertically,
  // the rows that do not fit scroll inside the box.
  const fills = async (windowHeight: number) => {
    const b = (await box.boundingBox())!;
    const doc = await page.evaluate(() => ({
      scroll: document.documentElement.scrollHeight,
      client: document.documentElement.clientHeight,
    }));
    expect(doc.scroll).toBeLessThanOrEqual(doc.client);
    // Nor does the content column: only the table box scrolls.
    const column = await page
      .getByTestId("page-content")
      .evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(column).toBeLessThanOrEqual(0);
    // Pager and bottom padding (about 6rem) are all that sit below the box.
    expect(b.y + b.height).toBeGreaterThan(windowHeight - 6 * 16 - 8);
  };
  await fills(900);
  await page.setViewportSize({ width: 1280, height: 620 });
  await fills(620);
  const v = await box.evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }));
  expect(v.scroll).toBeGreaterThan(v.client);
  await page.setViewportSize({ width: 1280, height: 900 });

  // The last page has fewer offers, and the box keeps its height.
  await page.goto(`/offers?page=${pages}`);
  await expect(page.getByText(`Page ${pages} of ${pages}`)).toBeVisible();
  await expect(rows).not.toHaveCount(10);
  expect(await rows.count()).toBeGreaterThan(0);
  expect((await box.boundingBox())!.height).toBe(height);

  // The header stays at the top of the box when its rows scroll.
  const head = page.locator("[data-testid=offers-table] th").first();
  expect(
    await head.evaluate((el) => [getComputedStyle(el).position, getComputedStyle(el).top]),
  ).toEqual(["sticky", "0px"]);

  // A narrower window: the table scrolls inside its box, the page itself does not.
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/offers");
  const widths = await box.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(widths.scroll).toBeGreaterThan(widths.client);
  const pageScroll = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(pageScroll).toBeLessThanOrEqual(0);
});

test("the triage list shows ten offers a page and J crosses to the next page", async ({ page }) => {
  await page.goto("/offers?view=triage");
  const rows = page.getByTestId("triage-row");
  await expect(rows).toHaveCount(10);
  await expect(page.getByRole("navigation", { name: "Pages" })).toContainText(/Page 1 of \d+/);
  const lastHref = (await rows.nth(9).getAttribute("href")) ?? "";
  const lastId = /sel=(\d+)/.exec(lastHref)![1];

  await rows.nth(9).click();
  await expect(rows.nth(9)).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("j");
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("navigation", { name: "Pages" })).toContainText(/Page 2 of \d+/);
  await expect(rows.first()).toHaveAttribute("aria-current", "true");

  // K from the first offer of page 2 goes back to the last offer of page 1.
  await page.keyboard.press("k");
  await expect(page).toHaveURL(/page=1/);
  await expect(page.locator('[data-testid="triage-row"][aria-current="true"]')).toHaveAttribute(
    "href",
    new RegExp(`sel=${lastId}(&|$)`),
  );
});

test("a page past the end goes to the last page; in triage its last offer is selected", async ({
  page,
}) => {
  await page.goto("/offers?page=999");
  await expect(page).toHaveURL(/page=\d+/);
  await expect(page).not.toHaveURL(/page=999/);
  await expect(page.getByTestId("offer-row").first()).toBeVisible();

  await page.goto("/offers?view=triage&page=999");
  await expect(page).not.toHaveURL(/page=999/);
  const rows = page.getByTestId("triage-row");
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  await expect(rows.nth(n - 1)).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("navigation", { name: "Pages" })).toBeVisible();
  // The keys still work: K moves to the offer before it.
  await page.keyboard.press("k");
  if (n > 1) await expect(rows.nth(n - 2)).toHaveAttribute("aria-current", "true");
  else await expect(rows.last()).toHaveAttribute("aria-current", "true");
});

test("Per page shows 10, 25 or 50 offers in a box of the same height, remembered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/offers?page=2");
  const rows = page.getByTestId("offer-row");
  const pager = page.getByText(/^Page 2 of (\d+)$/);
  await expect(pager).toBeVisible();
  const pages = Number(/of (\d+)/.exec(await pager.innerText())![1]);
  await page.goto(`/offers?page=${pages}`);
  await expect(page.getByText(`Page ${pages} of ${pages}`)).toBeVisible();
  const total = 10 * (pages - 1) + (await rows.count());
  expect(total).toBeGreaterThan(10);
  await page.goto("/offers?page=2");
  const box = page.locator('[data-slot="table-container"]').first();
  const height = (await box.boundingBox())!.height;
  const perPage = page.getByLabel("Per page");
  await expect(perPage).toHaveValue("10");
  expect(await perPage.locator("option").allTextContents()).toEqual(["10", "25", "50"]);

  // A new size goes back to page 1; the box keeps its height and the extra rows scroll inside it.
  await perPage.selectOption("25");
  await expect(page).not.toHaveURL(/page=/);
  await expect(rows).toHaveCount(Math.min(25, total));
  expect((await box.boundingBox())!.height).toBe(height);
  const pages25 = Math.ceil(total / 25);
  if (pages25 > 1) await expect(page.getByText(`Page 1 of ${pages25}`)).toBeVisible();
  else await expect(page.getByText(/^Page \d+ of \d+$/)).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 620 });
  const v = await box.evaluate((el) => ({ scroll: el.scrollHeight, client: el.clientHeight }));
  expect(v.scroll).toBeGreaterThan(v.client);
  const doc = await page.evaluate(
    () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
  );
  expect(doc).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 900 });

  // The choice survives reloads, sorting and filters.
  await page.reload();
  await expect(perPage).toHaveValue("25");
  await page.goto("/offers?sort=score&dir=asc");
  await expect(perPage).toHaveValue("25");
  await expect(rows).toHaveCount(Math.min(25, total));
  await page.goto("/offers?remote=remote");
  const remote = await rows.count();
  expect(remote).toBeGreaterThan(10);
  await expect(perPage).toHaveValue("25");

  // The triage view pages with the same size: past the end it lands on the last page of 25,
  // with that page's last offer selected.
  await page.goto("/offers?view=triage&page=999");
  const triageRows = page.getByTestId("triage-row");
  const lastPage25 = Math.ceil(total / 25);
  await expect(page).toHaveURL(new RegExp(`page=${lastPage25}(&|$)`));
  const onLast = total - 25 * (lastPage25 - 1);
  await expect(triageRows).toHaveCount(onLast);
  await expect(triageRows.nth(onLast - 1)).toHaveAttribute("aria-current", "true");
  await page.goto("/offers");

  await perPage.selectOption("50");
  await expect(rows).toHaveCount(Math.min(50, total));
  await perPage.selectOption("10");
  await expect(rows).toHaveCount(10);
  await expect(page.getByText(`Page 1 of ${pages}`)).toBeVisible();
});

test("in triage the selected offer and its card stay in view when the list is taller than the window", async ({
  page,
}) => {
  // A short window makes ten rows taller than it, as 25 or 50 rows do in a normal one (A-0074).
  await page.setViewportSize({ width: 1280, height: 480 });
  await page.goto("/offers?view=triage");
  const rows = page.getByTestId("triage-row");
  await expect(rows).toHaveCount(10);
  const card = page.getByTestId("decision-card");
  await rows.nth(9).click();
  await expect(rows.nth(9)).toHaveAttribute("aria-current", "true");
  await expect(rows.nth(9)).toBeInViewport();
  await expect(card).toBeInViewport();
  // At the end of the list, a card taller than the window keeps its heading on screen: it scrolls
  // inside its own column instead of being pushed up by the end of the grid (A-0074 gate 5).
  await page.setViewportSize({ width: 1100, height: 400 });
  expect((await card.boundingBox())!.height).toBeGreaterThan(400);
  const heading = card.getByRole("heading", { level: 2 }).first();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(heading).toBeInViewport({ ratio: 1 });
  // Scrolled down inside that column, the next offer's card still opens at its top.
  const column = page.getByTestId("triage-card-column");
  for (const key of ["k", "j"]) {
    await column.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
    expect(await column.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press(key);
    await expect.poll(() => column.evaluate((el) => el.scrollTop)).toBe(0);
    await expect(heading).toBeInViewport({ ratio: 1 });
  }
  await expect(rows.nth(9)).toHaveAttribute("aria-current", "true");
  await page.setViewportSize({ width: 1280, height: 480 });
  // J crosses to page 2: its first offer is selected and scrolled into view with its card.
  await page.keyboard.press("j");
  await expect(page).toHaveURL(/page=2/);
  await expect(rows.first()).toHaveAttribute("aria-current", "true");
  await expect(rows.first()).toBeInViewport();
  await expect(card).toBeInViewport();
});
