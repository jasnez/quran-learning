import { test, expect, type Page } from "@playwright/test";

/**
 * Phase 4, D6: the home page of a return visit leads with "Nastavi" and does not jump. Both
 * variants are in the static HTML; the root's data-has-progress, set before the first paint,
 * shows one of them, and the stored words arrive into places that already have their height.
 */

const PHONE = { width: 375, height: 812 };

/** Progress as the app stores it: stopped at El-Mulk 12 while reading, El-Fatiha started. */
const PROGRESS = {
  state: {
    lastSurahNumber: 67,
    lastAyahNumber: 12,
    lastSurahNameLatin: "El-Mulk",
    lastMode: "reader",
    timestamp: "2026-11-25T10:00:00.000Z",
    totalListeningTimeMs: 60000,
    surahsVisited: [1, 67],
    ayahsListened: 14,
    surahProgressMap: {
      1: {
        surahNumber: 1,
        totalAyahs: 7,
        ayahsListened: [1, 2],
        ayahsRead: [3],
        completionPercent: 28,
        lastAccessedAt: "2026-11-24T10:00:00.000Z",
        timeSpentMs: 20000,
      },
      67: {
        surahNumber: 67,
        totalAyahs: 30,
        ayahsListened: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        ayahsRead: [],
        completionPercent: 40,
        lastAccessedAt: "2026-11-25T10:00:00.000Z",
        timeSpentMs: 40000,
      },
    },
    tajwidLessonProgress: {},
    testResults: [],
  },
  version: 0,
};

/** Collects layout shifts that no input caused, from before the page's first script. */
async function watchLayoutShifts(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number; __shifts: string[] };
    w.__cls = 0;
    w.__shifts = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as {
        value: number;
        hadRecentInput: boolean;
        startTime: number;
        sources?: { node?: Node | null }[];
      }[]) {
        if (entry.hadRecentInput) continue;
        w.__cls += entry.value;
        const nodes = (entry.sources ?? [])
          .map((s) => (s.node instanceof Element ? `${s.node.tagName.toLowerCase()}.${s.node.className}`.slice(0, 60) : "?"))
          .join(", ");
        w.__shifts.push(`${entry.value.toFixed(4)} at ${Math.round(entry.startTime)} ms: ${nodes}`);
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
}

test.describe("Home", () => {
  test.use({ viewport: PHONE });

  test("return visit: Nastavi is near the top and the page does not jump", async ({ page }) => {
    await page.addInitScript((progress) => {
      localStorage.setItem("quran-learning-progress", JSON.stringify(progress));
    }, PROGRESS);
    await watchLayoutShifts(page);
    await page.goto("/");

    const card = page.getByRole("region", { name: "Nastavi" });
    await expect(card).toBeVisible();
    await expect(card).toContainText("El-Mulk, 12. ajet");
    await expect(card.getByRole("link", { name: "Nastavi čitanje" })).toHaveAttribute("href", "/surah/67?ayah=12");
    await expect(page.getByRole("heading", { level: 1, name: "Selam!" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Uči Kur'an od elifa do hatme" })).toBeHidden();

    const heading = await page.getByRole("heading", { level: 2, name: "Nastavi" }).boundingBox();
    expect(heading!.y).toBeLessThan(200);

    await page.waitForTimeout(3000);
    const { cls, shifts } = await page.evaluate(() => {
      const w = window as unknown as { __cls: number; __shifts: string[] };
      return { cls: w.__cls, shifts: w.__shifts };
    });
    expect(cls, `layout shifts: ${shifts.join(" | ")}`).toBeLessThan(0.05);

    // The stored progress is in the lists under it too.
    await expect(page.getByRole("link", { name: "Sure 0 završenih" })).toBeVisible();
    await expect(page.getByRole("link", { name: /El-Fātiḥa.*Pročitano: 3 od 7 ajeta/ })).toBeVisible();
  });

  test("first visit: the intro is shown, Nastavi is not", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Uči Kur'an od elifa do hatme" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Počni od Fatihe" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Nastavi" })).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Selam!" })).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Hatma 30 džuzeva" })).toBeVisible();
  });
});
