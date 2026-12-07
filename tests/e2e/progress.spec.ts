import { test, expect, type Page } from "@playwright/test";

/**
 * Phase 4, D9: /progress does not jump when the stored progress arrives. The build cannot know
 * the progress, so the static HTML holds the heading and "Tvoj put" only; the totals, the surah
 * list (whose default filter follows the progress) and the hatma come after hydration, into
 * room that is already kept for them.
 */

const PHONE = { width: 375, height: 812 };

/** Progress as the app stores it: El-Fatiha and El-Mulk started, nothing finished. */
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

async function layoutShift(page: Page) {
  await page.waitForTimeout(3000);
  return page.evaluate(() => {
    const w = window as unknown as { __cls: number; __shifts: string[] };
    return { cls: w.__cls, shifts: w.__shifts };
  });
}

const surahRows = (page: Page) => page.locator('ul[aria-labelledby="progress-surahs-heading"] > li');

test.describe("Progress", () => {
  test.use({ viewport: PHONE });

  test("return visit: the started surahs are shown and the page does not jump", async ({ page }) => {
    await page.addInitScript((progress) => {
      localStorage.setItem("quran-learning-progress", JSON.stringify(progress));
    }, PROGRESS);
    await watchLayoutShifts(page);
    await page.goto("/progress");

    await expect(page.getByRole("button", { name: "Započete", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(surahRows(page)).toHaveCount(2);
    await expect(page.locator("[data-progress-totals]")).toContainText("Započete sure: 2");
    await expect(page.getByRole("list", { name: "Hatma" }).getByRole("link")).toHaveCount(30);

    const { cls, shifts } = await layoutShift(page);
    expect(cls, `layout shifts: ${shifts.join(" | ")}`).toBeLessThan(0.05);
  });

  test("first visit: every surah is listed and the page does not jump", async ({ page }) => {
    await watchLayoutShifts(page);
    await page.goto("/progress");

    await expect(page.getByRole("button", { name: "Sve", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(surahRows(page)).toHaveCount(114);
    await expect(page.locator("[data-progress-totals]")).toHaveCount(0);

    const { cls, shifts } = await layoutShift(page);
    expect(cls, `layout shifts: ${shifts.join(" | ")}`).toBeLessThan(0.05);
  });
});
