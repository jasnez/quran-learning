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

/**
 * Notes, from before the page's first script, every ayah that is painted (frame by frame, with
 * the header's counter beside it) and every layout shift that no input caused.
 *
 * A shift counts only if something moved above the learn bar. The site footer lies behind the
 * learn bar and the tab bar until the page is scrolled; an ayah taller than the screen pushes it
 * out from there, which nobody sees, but the browser reports it (0.197 at El-Bekare 282).
 */
async function watchAyahAndShifts(page: Page) {
  await page.addInitScript(() => {
    type Shift = {
      value: number;
      hadRecentInput: boolean;
      sources?: { previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly }[];
    };
    const w = window as unknown as { __cls: number; __seen: string[] };
    w.__cls = 0;
    w.__seen = [];
    new PerformanceObserver((list) => {
      const barTop = document.querySelector("[data-learn-bar]")?.getBoundingClientRect().top ?? window.innerHeight;
      const aboveBar = (rect: DOMRectReadOnly) => rect.height > 0 && rect.top < barTop;
      for (const entry of list.getEntries() as unknown as Shift[]) {
        if (entry.hadRecentInput) continue;
        const sources = entry.sources ?? [];
        const seenMoving =
          sources.length === 0 || sources.some((s) => aboveBar(s.previousRect) || aboveBar(s.currentRect));
        if (seenMoving) w.__cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    const look = () => {
      const article = document.querySelector("article[aria-label$='ajet']");
      if (article && getComputedStyle(article).visibility !== "hidden") {
        const count = document.querySelector("[data-reader-count] [aria-hidden]")?.textContent ?? "";
        const label = `${article.getAttribute("aria-label")} ${count}`;
        if (w.__seen[w.__seen.length - 1] !== label) w.__seen.push(label);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}

async function seenAndShift(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as { __cls: number; __seen: string[] };
    return { cls: w.__cls, seen: w.__seen };
  });
}

test.describe("Learning screen", () => {
  test.use({ viewport: PHONE });

  // The static HTML holds ayah 1; the ayah of ?ayah is known only in the browser. Until it is
  // chosen the ayah is covered, so the first ayah never shows and nothing jumps (was 0.86 of
  // layout shift at El-Bekare 282 on a phone).
  test("opened at a later ayah: the first ayah never shows and the page does not jump", async ({ page }) => {
    await watchAyahAndShifts(page);
    await page.goto("/learn/2?ayah=282");
    await expect(page.getByRole("article", { name: "282. ajet" })).toBeVisible();
    await expect(page.locator("[data-reader-count]")).toContainText("282/286");
    await page.waitForTimeout(1500);

    const { cls, seen } = await seenAndShift(page);
    expect(seen).toEqual(["282. ajet 282/286"]);
    expect(cls, `layout shift ${cls}`).toBeLessThan(0.05);
  });

  test("Nastavi učenje from home opens the stored ayah without showing the first one", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "quran-learning-progress",
        JSON.stringify({
          state: {
            lastSurahNumber: 2,
            lastAyahNumber: 282,
            lastSurahNameLatin: "El-Bekare",
            lastMode: "learning",
            timestamp: "2026-11-25T10:00:00.000Z",
            totalListeningTimeMs: 0,
            surahsVisited: [2],
            ayahsListened: 0,
            surahProgressMap: {},
            tajwidLessonProgress: {},
            testResults: [],
          },
          version: 0,
        }),
      );
    });
    await watchAyahAndShifts(page);
    await page.goto("/");
    await page.getByRole("region", { name: "Nastavi" }).getByRole("link", { name: "Nastavi učenje" }).click();
    await expect(page).toHaveURL(/\/learn\/2\?ayah=282/);
    await expect(page.getByRole("article", { name: "282. ajet" })).toBeVisible();
    await page.waitForTimeout(1000);

    expect((await seenAndShift(page)).seen).toEqual(["282. ajet 282/286"]);
  });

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
