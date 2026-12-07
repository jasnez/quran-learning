// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { THEME_INIT_SCRIPT } from "../themeInitScript";

const KEY = "quran-learning-settings";

function run() {
  new Function(THEME_INIT_SCRIPT)();
}

describe("THEME_INIT_SCRIPT (inline theme script in <head>)", () => {
  beforeEach(() => {
    localStorage.clear();
    const html = document.documentElement;
    html.removeAttribute("data-theme");
    html.setAttribute("data-arabic-font", "naskh");
    html.classList.remove("dark");
  });

  it("is syntactically valid JavaScript", () => {
    expect(() => new Function(THEME_INIT_SCRIPT)).not.toThrow();
  });

  it("applies a persisted dark theme and Uthmani font", () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ state: { theme: "dark", arabicFontStyle: "uthmanic" }, version: 0 })
    );
    run();
    const html = document.documentElement;
    expect(html.getAttribute("data-theme")).toBe("dark");
    expect(html.classList.contains("dark")).toBe(false);
    expect(html.getAttribute("data-arabic-font")).toBe("uthmanic");
  });

  it("applies sepia without adding the dark class", () => {
    localStorage.setItem(KEY, JSON.stringify({ state: { theme: "sepia" } }));
    run();
    const html = document.documentElement;
    expect(html.getAttribute("data-theme")).toBe("sepia");
    expect(html.classList.contains("dark")).toBe(false);
  });

  it("sets data-tajwid-lines before paint only when colors and lines are both on", () => {
    const html = document.documentElement;
    const cases: [boolean, boolean, boolean][] = [
      [true, true, true],
      [true, false, false],
      [false, true, false],
    ];
    for (const [colors, lines, present] of cases) {
      html.removeAttribute("data-tajwid-lines");
      localStorage.setItem(KEY, JSON.stringify({ state: { theme: "light", showTajwidColors: colors, showTajwidLines: lines } }));
      run();
      expect(html.hasAttribute("data-tajwid-lines"), `colors ${colors}, lines ${lines}`).toBe(present);
    }
  });

  it("does nothing and does not throw when storage is empty or corrupt", () => {
    run();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    localStorage.setItem(KEY, "{not json");
    expect(run).not.toThrow();
    expect(document.documentElement.getAttribute("data-arabic-font")).toBe("naskh");
  });
});

// The home page has both variants in its static HTML; this attribute picks the returning one
// before the first paint (Phase 4, D6), so someone who comes back never sees the intro first.
describe("THEME_INIT_SCRIPT: data-has-progress", () => {
  const PROGRESS_KEY = "quran-learning-progress";
  const html = document.documentElement;
  const progress = (state: object) => localStorage.setItem(PROGRESS_KEY, JSON.stringify({ state, version: 0 }));

  beforeEach(() => {
    localStorage.clear();
    html.removeAttribute("data-has-progress");
    html.removeAttribute("data-theme");
  });

  it("uses the progress store's storage key", async () => {
    const { PROGRESS_STORAGE_KEY } = await import("@/store/progressStore");
    expect(PROGRESS_STORAGE_KEY).toBe(PROGRESS_KEY);
    expect(THEME_INIT_SCRIPT).toContain(`'${PROGRESS_KEY}'`);
  });

  it("sets the attribute when a last position is stored", () => {
    progress({ lastSurahNumber: 67, lastAyahNumber: 12 });
    run();
    expect(html.hasAttribute("data-has-progress")).toBe(true);
  });

  it("does not set it for progress without a position", () => {
    progress({ lastSurahNumber: 0, totalListeningTimeMs: 5000 });
    run();
    expect(html.hasAttribute("data-has-progress")).toBe(false);
  });

  it("does not set it for empty or broken storage, and does not throw", () => {
    run();
    expect(html.hasAttribute("data-has-progress")).toBe(false);
    localStorage.setItem(PROGRESS_KEY, "{not json");
    expect(run).not.toThrow();
    expect(html.hasAttribute("data-has-progress")).toBe(false);
    localStorage.setItem(PROGRESS_KEY, "null");
    expect(run).not.toThrow();
    expect(html.hasAttribute("data-has-progress")).toBe(false);
  });

  it("still sets the theme and font when the progress is broken, and the attribute when the settings are", () => {
    localStorage.setItem(KEY, JSON.stringify({ state: { theme: "sepia", arabicFontStyle: "uthmanic" } }));
    localStorage.setItem(PROGRESS_KEY, "{not json");
    run();
    expect(html.getAttribute("data-theme")).toBe("sepia");
    expect(html.getAttribute("data-arabic-font")).toBe("uthmanic");

    localStorage.setItem(KEY, "{not json");
    progress({ lastSurahNumber: 1 });
    run();
    expect(html.hasAttribute("data-has-progress")).toBe(true);
  });
});
