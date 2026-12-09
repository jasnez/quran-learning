/**
 * @vitest-environment jsdom
 *
 * The learn bar (Phase 4, D8): on the learning screen it is the player. One bar above the tab
 * bar holds what the screen's own controls and the global player had: previous and next ayah,
 * play and pause, "Nastavi" between ayahs, repeat, save, and the three display options.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Ayah, SurahSummary } from "@/types/quran";
import { setAwaiting, setPendingHandler } from "@/lib/audio/pendingAdvance";
import { useBookmarkStore } from "@/store/bookmarkStore";
import { usePlayerStore } from "@/store/playerStore";
import { useProgressStore } from "@/store/progressStore";
import { useSettingsStore } from "@/store/settingsStore";
import { LearnBar } from "../LearnBar";

vi.mock("@/lib/audio/audioManager", () => ({
  play: vi.fn(() => Promise.resolve()),
  pause: vi.fn(),
}));

const surah: SurahSummary = {
  id: "112",
  surahNumber: 112,
  slug: "al-ikhlas",
  nameArabic: "الإخلاص",
  nameLatin: "El-Iḫlāṣ",
  nameBosnian: "Ihlas",
  revelationType: "meccan",
  ayahCount: 4,
};

const ayahs = [1, 2, 3, 4].map(
  (n) =>
    ({
      id: `112:${n}`,
      ayahNumber: n,
      ayahNumberGlobal: 6221 + n,
      juz: 30,
      page: 604,
      arabicText: `a${n}`,
      transliteration: `t${n}`,
      translationBosnian: `p${n}`,
      tajwidSegments: [{ text: `a${n}`, rule: "normal" }],
      audio: { reciterId: "x", url: `/a${n}.mp3`, durationMs: 0 },
    }) as Ayah,
);

const player = () => usePlayerStore.getState();
const bar = () => screen.getByRole("region", { name: "Kontrole učenja" });
const button = (name: string | RegExp) => within(bar()).getByRole("button", { name });

function renderBar(currentIndex = 1) {
  usePlayerStore.getState().setQueue(ayahs, "learn");
  usePlayerStore.getState().goToAyah(ayahs[currentIndex]);
  return render(<LearnBar surah={surah} ayahs={ayahs} currentIndex={currentIndex} />);
}

beforeEach(() => {
  usePlayerStore.setState(usePlayerStore.getInitialState(), true);
  useSettingsStore.setState(useSettingsStore.getInitialState(), true);
  useBookmarkStore.setState(useBookmarkStore.getInitialState(), true);
  useProgressStore.setState(useProgressStore.getInitialState(), true);
  document.documentElement.removeAttribute("data-has-learn-bar");
});
afterEach(() => {
  cleanup();
  setPendingHandler(null);
  setAwaiting(null);
});

describe("LearnBar: where it is", () => {
  it("is one named region, fixed above the tab bar, as tall as its token", () => {
    renderBar();
    expect(bar()).toHaveAttribute("data-learn-bar");
    expect(bar()).toHaveClass("fixed", "bottom-[var(--bar-nav-now)]", "h-[var(--bar-learn)]", "z-player");
  });

  it("marks the root while it is in the page, so the page ends above it without :has()", () => {
    const { unmount } = renderBar();
    expect(document.documentElement).toHaveAttribute("data-has-learn-bar");
    unmount();
    expect(document.documentElement).not.toHaveAttribute("data-has-learn-bar");
  });

  it("shows how far the surah is with a line, for the eye only", () => {
    renderBar(1);
    const line = bar().querySelector<HTMLElement>("[data-learn-progress]")!;
    expect(line).toHaveAttribute("aria-hidden", "true");
    expect(line.style.width).toBe("50%");
  });
});

describe("LearnBar: ayah controls", () => {
  it("has previous, play, next and save, each at least 44 px", () => {
    renderBar();
    for (const name of ["Prethodni ajet", "Sljedeći ajet", "Sačuvaj 2. ajet", "Ponavljanje: isključeno"]) {
      expect(button(name)).toHaveClass("h-11", "w-11");
    }
    // The one filled button of the bar, a step larger.
    expect(button("Pusti ajet")).toHaveClass("bg-accent", "h-12", "w-12");
  });

  it("previous and next move without starting the sound (QA P2-2)", async () => {
    const user = userEvent.setup();
    const { rerender } = renderBar(1);
    await user.click(button("Sljedeći ajet"));
    expect(player().currentAyahId).toBe("112:3");
    expect(player().isPlaying).toBe(false);
    expect(player().activeAudioSrc).toBeNull();
    // The screen follows the player's ayah and passes its index down.
    rerender(<LearnBar surah={surah} ayahs={ayahs} currentIndex={2} />);
    await user.click(button("Prethodni ajet"));
    expect(player().currentAyahId).toBe("112:2");
    expect(player().isPlaying).toBe(false);
  });

  it("turns previous off at the first ayah and next at the last", async () => {
    const user = userEvent.setup();
    renderBar(0);
    expect(button("Prethodni ajet")).toHaveAttribute("aria-disabled", "true");
    expect(button("Sljedeći ajet")).not.toHaveAttribute("aria-disabled");
    await user.click(button("Prethodni ajet"));
    expect(player().currentAyahId).toBe("112:1");
    cleanup();
    renderBar(3);
    expect(button("Sljedeći ajet")).toHaveAttribute("aria-disabled", "true");
    expect(button("Prethodni ajet")).not.toHaveAttribute("aria-disabled");
    await user.click(button("Sljedeći ajet"));
    expect(player().currentAyahId).toBe("112:4");
  });

  // A disabled button drops focus to the page; then the next Tab starts from the top, in the
  // middle of learning. Off with aria-disabled, the button stays where the keyboard is.
  it("keeps keyboard focus on next when it reaches the last ayah", async () => {
    const user = userEvent.setup();
    const { rerender } = renderBar(2);
    const next = button("Sljedeći ajet");
    next.focus();
    await user.keyboard("{Enter}");
    expect(player().currentAyahId).toBe("112:4");
    rerender(<LearnBar surah={surah} ayahs={ayahs} currentIndex={3} />);
    expect(button("Sljedeći ajet")).toHaveFocus();
    expect(button("Sljedeći ajet")).not.toBeDisabled();
    expect(button("Sljedeći ajet")).toHaveAttribute("aria-disabled", "true");
    expect(button("Sljedeći ajet")).toHaveClass("aria-disabled:opacity-40");
  });

  it("plays the ayah on screen as part of a learn queue, and then offers pause", async () => {
    const user = userEvent.setup();
    const { rerender } = renderBar(1);
    await user.click(button("Pusti ajet"));
    expect(player().currentAyahId).toBe("112:2");
    expect(player().isPlaying).toBe(true);
    expect(player().queueSource).toBe("learn");
    expect(useProgressStore.getState().lastMode).toBe("learning");
    rerender(<LearnBar surah={surah} ayahs={ayahs} currentIndex={1} />);
    await user.click(button("Pauziraj"));
    expect(player().isPlaying).toBe(false);
  });

  // The same names as the reader's save button, so the ayah is said (it was "Sačuvaj ajet").
  it("saves the ayah and says which one, and that it is saved, in the button's name", async () => {
    const user = userEvent.setup();
    renderBar(1);
    await user.click(button("Sačuvaj 2. ajet"));
    expect(useBookmarkStore.getState().bookmarks).toHaveLength(1);
    expect(button("Ukloni 2. ajet iz sačuvanih")).toBeInTheDocument();
  });
});

describe("LearnBar: between two ayahs", () => {
  it("replaces play with Nastavi and the seconds left, and continues on a click", async () => {
    const user = userEvent.setup();
    const handler = vi.fn();
    setPendingHandler(handler);
    renderBar(1);
    act(() => setAwaiting({ countdown: 3 }));
    // The seconds on the button are in its name too (WCAG 2.5.3, label in name).
    const go = button("Nastavi na sljedeći ajet, 3s");
    expect(go).toHaveTextContent("3s");
    expect(within(bar()).queryByRole("button", { name: /^Pusti ajet$|^Pauziraj$/ })).not.toBeInTheDocument();
    await user.click(go);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("says Nastavi when it waits for the reader, with no countdown", () => {
    renderBar(1);
    act(() => setAwaiting({ countdown: null }));
    expect(button("Nastavi na sljedeći ajet")).toHaveTextContent("Nastavi");
  });
});

describe("LearnBar: options", () => {
  it("names the repeat button by its state and cycles it", async () => {
    const user = userEvent.setup();
    renderBar();
    await user.click(button("Ponavljanje: isključeno"));
    expect(button("Ponavljanje: sura")).toBeInTheDocument();
    await user.click(button("Ponavljanje: sura"));
    expect(button("Ponavljanje: ajet")).toBeInTheDocument();
    await user.click(button("Ponavljanje: ajet"));
    expect(button("Ponavljanje: isključeno")).not.toHaveAttribute("aria-pressed");
  });

  it("has three chips in a named group: word by word, transcription, translation", async () => {
    const user = userEvent.setup();
    renderBar();
    const group = within(bar()).getByRole("group", { name: "Opcije učenja" });
    const chips = within(group).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual(["Riječ po riječ", "Transkripcija", "Prijevod"]);
    expect(chips.map((c) => c.getAttribute("aria-pressed"))).toEqual(["false", "true", "true"]);

    await user.click(chips[1]);
    expect(useSettingsStore.getState().showTransliteration).toBe(false);
    await user.click(chips[2]);
    expect(useSettingsStore.getState().showTranslation).toBe(false);
    await user.click(chips[0]);
    expect(usePlayerStore.getState().wordByWordMode).toBe(true);
  });

  it("does not shout: no uppercase", () => {
    renderBar();
    expect(bar().innerHTML).not.toContain("uppercase");
  });
});
