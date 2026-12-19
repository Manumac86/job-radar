import { expect, test, type Page } from "@playwright/test";

// The grouped rail, the bell and the focus ring (redesign D1, group 1).
const rail = (page: Page) => page.locator('[data-sidebar="sidebar"]').first();

test("the rail groups the screens, with the system at its foot", async ({ page }) => {
  await page.goto("/");
  const groups = rail(page).getByRole("list");
  await expect(rail(page).getByRole("list", { name: "Home" })).toContainText("Today");
  await expect(rail(page).getByRole("list", { name: "Search" })).toContainText("Offers");
  await expect(rail(page).getByRole("list", { name: "Search" })).toContainText("People");
  await expect(rail(page).getByRole("list", { name: "Process" })).toContainText("Pipeline");
  await expect(rail(page).getByRole("list", { name: "System" })).toContainText("Sources");
  await expect(rail(page).getByRole("list", { name: "System" })).toContainText("Settings");
  // Notifications moved to the bell; screens that do not exist yet have no entry.
  await expect(groups.getByRole("link", { name: "Notifications" })).toHaveCount(0);
  await expect(rail(page).getByRole("list", { name: "Search" })).toContainText("Companies");
  await expect(rail(page).getByText(/^\d+$/).first()).toBeVisible();
});

test("the bell shows the unread count and opens the notifications", async ({ page }) => {
  await page.goto("/");
  const bell = page.getByTestId("bell");
  await expect(bell).toHaveAccessibleName(/^Notifications(, \d+ unread)?$/);
  await bell.click();
  await expect(page).toHaveURL(/\/notifications$/);
});

test("Skip to results moves focus past the rail", async ({ page }) => {
  await page.goto("/offers");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to results" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#page-content$/);
});

for (const scheme of ["light", "dark"] as const) {
  test(`an outline button shows a visible focus ring (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/offers?q=Northwind");
    await page.getByRole("link", { name: "Contract AI Engineer" }).click();
    // Focus an outline button from the keyboard, then read its ring.
    const button = page.getByRole("button", { name: "Copy draft" });
    await expect(button).toHaveAttribute("data-variant", "outline");
    await button.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();
    const ring = await button.evaluate((el) => {
      const s = getComputedStyle(el);
      return { shadow: s.boxShadow, outline: s.outlineStyle, width: s.outlineWidth };
    });
    expect(ring.shadow !== "none" || (ring.outline !== "none" && ring.width !== "0px")).toBe(true);
  });
}
