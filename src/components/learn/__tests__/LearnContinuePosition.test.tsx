/**
 * @vitest-environment jsdom
 *
 * QA P2-1: learn mode opens at ?ayah=N (the "Učenje" button of the home card)
 * and saves the ayah being learned as the "Nastavi učenje" position.
 */
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LearnModeContent } from "../LearnModeContent";
import { usePlayerStore } from "@/store/playerStore";
import { useProgressStore } from "@/store/progressStore";
import type { Ayah, SurahSummary } from "@/types/quran";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

const url = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(url.search),
}));
vi.mock("@/lib/audio/audioManager", () => ({
  play: () => Promise.resolve(),
  pause: () => {},
  seek: () => {},
}));

const surah: SurahSummary = {
  id: "2",
  surahNumber: 2,
  slug: "al-baqarah",
  nameArabic: "البقرة",
  nameLatin: "El-Bekare",
  nameBosnian: "Krava",
  revelationType: "medinan",
  ayahCount: 3,
};

const ayah = (n: number): Ayah =>
  ({
    id: `2:${n}`,
    ayahNumber: n,
    ayahNumberGlobal: 7 + n,
    juz: 1,
    page: 2,
    arabicText: "الٓمٓ",
    transliteration: "",
    translationBosnian: "",
    tajwidSegments: [{ text: "الٓمٓ", rule: "normal" }],
    audio: { reciterId: "mishary-alafasy", url: "", durationMs: 0 },
  }) as Ayah;

const ayahs = [ayah(1), ayah(2), ayah(3)];

function lastPosition() {
  const { lastSurahNumber, lastAyahNumber, lastMode } = useProgressStore.getState();
  return { lastSurahNumber, lastAyahNumber, lastMode };
}

describe("LearnModeContent and the continue position", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve([]) })));
    usePlayerStore.setState(usePlayerStore.getInitialState(), true);
    useProgressStore.setState(useProgressStore.getInitialState(), true);
    localStorage.clear();
    url.search = "";
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("opens at the ayah given by ?ayah", () => {
    url.search = "ayah=2";
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    expect(screen.getByText("Ajet 2 od 3")).toBeInTheDocument();
    expect(usePlayerStore.getState().currentAyahId).toBe("2:2");
  });

  it("saves the ayah opened from ?ayah as the learning position", () => {
    url.search = "ayah=3";
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    expect(lastPosition()).toEqual({ lastSurahNumber: 2, lastAyahNumber: 3, lastMode: "learning" });
  });

  it("does not count ayah 1 as read when it opens at ?ayah", () => {
    url.search = "ayah=3";
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    expect([...useProgressStore.getState().surahProgressMap[2].ayahsRead]).toEqual([3]);
  });

  it("moves audio of this surah that is playing to ?ayah and keeps it playing", () => {
    act(() => {
      usePlayerStore.getState().setQueue(ayahs, "surah");
      usePlayerStore.getState().play(ayahs[0]);
    });
    url.search = "ayah=3";
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    const { currentAyahId, isPlaying, activeAudioSrc } = usePlayerStore.getState();
    expect({ currentAyahId, isPlaying, activeAudioSrc }).toEqual({
      currentAyahId: "2:3",
      isPlaying: true,
      activeAudioSrc: "/audio/mishary-alafasy/002003.mp3",
    });
  });

  it("opens at the first ayah when ?ayah is not an ayah of the surah", () => {
    url.search = "ayah=9";
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    expect(screen.getByText("Ajet 1 od 3")).toBeInTheDocument();
    expect(lastPosition()).toEqual({ lastSurahNumber: 2, lastAyahNumber: 1, lastMode: "learning" });
  });

  it("moves the learning position along with Sljedeći ajet", async () => {
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    await userEvent.click(screen.getByRole("button", { name: "Sljedeći ajet" }));
    await userEvent.click(screen.getByRole("button", { name: "Sljedeći ajet" }));
    expect(lastPosition()).toEqual({ lastSurahNumber: 2, lastAyahNumber: 3, lastMode: "learning" });
  });
});

// The static HTML holds ayah 1. Opened at ?ayah=N, the inline script in <head> covers the ayah
// before the first paint (data-learn-entry on the root, themeInitScript.ts) and globals.css hides
// what would show the wrong ayah; learn mode takes the cover off once the ayah is chosen.
describe("LearnModeContent and the cover of a later entry ayah", () => {
  const root = document.documentElement;
  const css = readFileSync(path.join(HERE, "../../../app/globals.css"), "utf-8").replace(/\/\*[\s\S]*?\*\//g, "");

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve([]) })));
    usePlayerStore.setState(usePlayerStore.getInitialState(), true);
    useProgressStore.setState(useProgressStore.getInitialState(), true);
    localStorage.clear();
    url.search = "";
    root.setAttribute("data-learn-entry", "");
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    root.removeAttribute("data-learn-entry");
  });

  it("takes the cover off once it shows the ayah from ?ayah", () => {
    url.search = "ayah=3";
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    expect(screen.getByRole("article", { name: "3. ajet" })).toBeInTheDocument();
    expect(root.hasAttribute("data-learn-entry")).toBe(false);
  });

  it("takes the cover off when ?ayah is not an ayah of the surah", () => {
    url.search = "ayah=9";
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    expect(root.hasAttribute("data-learn-entry")).toBe(false);
  });

  it("marks the ayah so that the cover can hide it", () => {
    render(<LearnModeContent surah={surah} ayahs={ayahs} />);
    expect(screen.getByRole("article", { name: "1. ajet" })).toHaveAttribute("data-learn-ayah");
  });

  it("the cover hides the ayah and the header's counter, and keeps their room", () => {
    const rule = css.match(/html\[data-learn-entry\] \[data-learn-ayah\][^{]*\{([^}]*)\}/);
    expect(rule?.[0]).toMatch(/html\[data-learn-entry\] \[data-reader-count\]/);
    expect(rule?.[1]).toMatch(/visibility:\s*hidden/);
    expect(rule?.[1]).not.toMatch(/display/);
  });
});
