import type { Page } from "@playwright/test";

/**
 * Opens a folded block on the offer detail (redesign D3): "why", "draft", "company",
 * "description", "details", "score-history" or "timeline". Blocks fold by default in a fresh
 * browser, and remember their state per device.
 */
export async function openFold(page: Page, id: string): Promise<void> {
  const fold = page.locator(`details[data-fold="${id}"]`);
  if ((await fold.getAttribute("open")) === null) await fold.locator(":scope > summary").click();
}
