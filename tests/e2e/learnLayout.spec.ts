import { test, expect, type Page } from "@playwright/test";

/**
 * Phase 4, D8: on the learning screen the ayah and every control are on the first screen of a
 * phone, in one bar above the tab bar; and the path home -> reader -> learning -> home keeps the
 * place where the visitor stopped.
 */

const PHONE = { width: 375, height: 812 };

async function box(page: Page, selector: string) {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`no box for ${selector}`);
  return b;
}

test.describe("Learning screen", () => {
  test.use({ viewport: PHONE });

  test("the ayah and every control of the learn bar are on the first screen, above the tab bar", async ({ page }) => {
    await page.goto("/learn/36");
    const bar = page.getByRole("region", { name: "Kontrole učenja" });
    await expect(bar).toBeVisible();
    await expect(page.getByRole("region", { name: "Kontrole zvuka" })).toHaveCount(0);

    const tabBar = await box(page, 'nav[aria-label="Mobilna navigacija"]');
    const header = await box(page, "header[role='banner']");
    const barBox = (await bar.boundingBox())!;
    // One bar, sitting on the tab bar.
    expect(Math.round(barBox.y + barBox.height)).toBe(Math.round(tabBar.y));

    const article = (await page.getByRole("article", { name: "1. ajet" }).boundingBox())!;
    expect(article.y).toBeGreaterThanOrEqual(header.y + header.height);
    expect(article.y + article.height).toBeLessThanOrEqual(barBox.y);

    const buttons = bar.getByRole("button");
    const count = await buttons.count();
    expect(count).toBe(8);
    for (let i = 0; i < count; i += 1) {
      const b = (await buttons.nth(i).boundingBox())!;
      expect(b.y, await buttons.nth(i).innerText()).toBeGreaterThanOrEqual(barBox.y);
      expect(b.y + b.height).toBeLessThanOrEqual(tabBar.y);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(PHONE.width);
    }

    // The app header carries the surah and the ayah being learned.
    await expect(page.locator("[data-reader-count]")).toContainText("1/83");
    await bar.getByRole("button", { name: "Sljedeći ajet" }).click();
    await expect(page.locator("[data-reader-count]")).toContainText("2/83");
    await expect(page.getByRole("article", { name: "2. ajet" })).toBeVisible();
  });

  test("the page ends above the learn bar", async ({ page }) => {
    await page.goto("/learn/36");
    await expect(page.getByRole("region", { name: "Kontrole učenja" })).toBeVisible();
    const padding = await page.evaluate(
      () => getComputedStyle(document.querySelector("[data-scroll-container]")!).paddingBottom,
    );
    // Tab bar 56 px + learn bar 104 px.
    expect(padding).toBe("160px");
  });

  test("home, reader, learning and back home: the place is kept", async ({ page }) => {
    await page.goto("/surah/67");
    await page.getByRole("button", { name: "Pusti 2. ajet", exact: true }).click();
    await expect(page.getByRole("region", { name: "Kontrole zvuka" })).toBeVisible();

    await page.getByRole("link", { name: "Uči ajet po ajet" }).click();
    await expect(page).toHaveURL(/\/learn\/67/);
    const bar = page.getByRole("region", { name: "Kontrole učenja" });
    await expect(bar).toBeVisible();
    // The player's own bar gives way to the learn bar; the audio it started goes on.
    await expect(page.getByRole("region", { name: "Kontrole zvuka" })).toHaveCount(0);
    await expect(page.getByRole("article", { name: "2. ajet" })).toBeVisible();

    await bar.getByRole("button", { name: "Sljedeći ajet" }).click();
    await expect(page.getByRole("article", { name: "3. ajet" })).toBeVisible();

    // By keyboard: on the dev server Next's own indicator sits over the first tab's corner.
    await page.getByRole("link", { name: "Početna" }).press("Enter");
    await expect(page).toHaveURL(/\/$/);
    const card = page.getByRole("region", { name: "Nastavi" });
    await expect(card).toContainText("El-Mulk, 3. ajet");
    await expect(card.getByRole("link", { name: "Nastavi učenje" })).toHaveAttribute("href", "/learn/67?ayah=3");
  });
});
