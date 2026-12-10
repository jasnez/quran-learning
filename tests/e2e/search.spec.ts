import { test, expect, type Page } from "@playwright/test";

/**
 * Types the query and waits for the first result. The results come after the debounce and the
 * download of the search index, so a fixed pause is not enough.
 */
async function search(page: Page, query: string) {
  await page.goto("/search");
  await page.locator("input[type='search'], input[type='text']").first().fill(query);
  await expect(page.locator("a[href^='/surah/']").first()).toBeVisible({ timeout: 15_000 });
}

test.describe("Pretraga", () => {
  test("stranica za pretragu se učitava", async ({ page }) => {
    await page.goto("/search");
    await expect(page).toHaveURL("/search");
    await expect(page.locator("h1")).not.toContainText("Greška");
  });

  test("pretraga po bosanskom tekstu vraća rezultate", async ({ page }) => {
    await search(page, "milostiv");
  });

  test("pretraga po arapskom tekstu radi", async ({ page }) => {
    await search(page, "بسم");
    await expect(page.locator("body")).not.toContainText("Greška");
  });

  // Polje je u statičkom HTML-u prije nego što stigne skripta stranice. Na sporoj vezi se u njega
  // može pisati prije toga; taj tekst se gubio u svakom pregledniku.
  test("tekst upisan prije nego što stranica oživi ostaje i pretražuje se", async ({ page }) => {
    await page.route(/\.js(\?.*)?$/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto("/search", { waitUntil: "domcontentloaded" });
    const input = page.locator("#search-input");
    await input.click();
    await page.keyboard.type("Rahman");

    await expect(page.locator("a[href^='/surah/']").first()).toBeVisible({ timeout: 15_000 });
    await expect(input).toHaveValue("Rahman");
  });

  test("klik na rezultat pretrage otvara suru", async ({ page }) => {
    await search(page, "Rahman");
    await page.locator("a[href^='/surah/']").first().click();
    await expect(page).toHaveURL(/\/surah\//);
  });
});
