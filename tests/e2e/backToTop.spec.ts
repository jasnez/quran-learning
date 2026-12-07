import { test, expect } from "@playwright/test";

/**
 * Phase 4, D10: the back-to-top button sits above the bottom bars and, at the end of a page,
 * never covers a link or a button (it used to sit on the last navigation of a surah and a lesson).
 */

const PHONE = { width: 375, height: 812 };

// A surah (ends with the neighbouring surahs) and a lesson (ends with the neighbouring lessons).
for (const route of ["/surah/112", "/tajwid/mad-duljenje"]) {
  test(`back to top covers no link or button at the end of ${route}`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto(route);
    await page.waitForLoadState("load");
    // To the very end, in steps: the button appears after 400 px and the header slides away.
    for (let i = 0; i < 40; i += 1) {
      const atEnd = await page.evaluate(() => {
        window.scrollBy(0, 600);
        return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      });
      if (atEnd) break;
    }
    await page.waitForTimeout(500);

    const button = page.getByTestId("back-to-top");
    await expect(button).toBeVisible();

    const covered = await page.evaluate(() => {
      const b = document.querySelector('[data-testid="back-to-top"]')!.getBoundingClientRect();
      const hit = (r: DOMRect) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top;
      return [...document.querySelectorAll<HTMLElement>("a, button")]
        .filter((el) => el.dataset.testid !== "back-to-top")
        // Fixed bars are not under it: the button floats above them by design.
        .filter((el) => !el.closest("nav[aria-label='Mobilna navigacija'], [data-audio-player], [data-learn-bar], header[role='banner']"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && hit(r);
        })
        .map((el) => (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40));
    });
    expect(covered).toEqual([]);

    // And it is clear of the bottom bars.
    const gap = await page.evaluate(() => {
      const b = document.querySelector('[data-testid="back-to-top"]')!.getBoundingClientRect();
      const bars = [...document.querySelectorAll("nav[aria-label='Mobilna navigacija'], [data-audio-player], [data-learn-bar]")]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.height > 0);
      return Math.min(...bars.map((r) => r.top)) - b.bottom;
    });
    expect(gap).toBeGreaterThanOrEqual(8);
  });
}
