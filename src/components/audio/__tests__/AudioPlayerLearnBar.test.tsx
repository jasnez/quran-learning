/**
 * @vitest-environment jsdom
 *
 * The player and the learn bar (Phase 4, D8). On the learning screen one bar is shown, the learn
 * bar; the player keeps the audio logic it owns, hides its own bar, and tells the learn bar when
 * it waits between two ayahs.
 */
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { AudioPlayer } from "../AudioPlayer";
import { continueNow, getAwaiting, registerLearnBar } from "@/lib/audio/pendingAdvance";
import { usePlayerStore } from "@/store/playerStore";
import { useProgressStore } from "@/store/progressStore";
import { useSettingsStore } from "@/store/settingsStore";
import type { Ayah } from "@/types/quran";

const audio = vi.hoisted(() => ({ onEnded: null as (() => void) | null }));
vi.mock("@/lib/audio/audioManager", () => ({
  loadAudio: vi.fn(),
  play: vi.fn(() => Promise.resolve()),
  pause: vi.fn(),
  seek: vi.fn(),
  setPlaybackRate: vi.fn(),
  getCurrentTime: () => 0,
  getDuration: () => NaN,
  onTimeUpdate: () => () => {},
  onCanSeek: () => () => {},
  onDurationChange: () => () => {},
  onEnded: (cb: () => void) => {
    audio.onEnded = cb;
    return () => {
      if (audio.onEnded === cb) audio.onEnded = null;
    };
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const ayah = (n: number): Ayah =>
  ({
    id: `2:${n}`,
    ayahNumber: n,
    ayahNumberGlobal: 7 + n,
    juz: 1,
    page: 2,
    arabicText: "",
    transliteration: "",
    translationBosnian: "",
    tajwidSegments: [],
    audio: { reciterId: "mishary-alafasy", url: "", durationMs: 0 },
  }) as Ayah;
const ayahs = [ayah(1), ayah(2), ayah(3)];

function playFirst() {
  act(() => {
    usePlayerStore.getState().setQueue(ayahs, "learn");
    usePlayerStore.getState().play(ayahs[0]);
  });
}

let leaveBar = () => {};

beforeEach(() => {
  usePlayerStore.setState(usePlayerStore.getInitialState(), true);
  useProgressStore.setState(useProgressStore.getInitialState(), true);
  useSettingsStore.setState({ repeatMode: "off", autoPlayNext: true, pauseAfterAyah: "off" });
  localStorage.clear();
  audio.onEnded = null;
});
afterEach(() => {
  cleanup();
  act(() => leaveBar());
  leaveBar = () => {};
  vi.useRealTimers();
});

describe("AudioPlayer while a learn bar is in the page", () => {
  it("hides its own bar and keeps running: the next ayah still follows the one that ended", () => {
    act(() => {
      leaveBar = registerLearnBar();
    });
    const { container } = render(<AudioPlayer />);
    playFirst();
    const region = container.querySelector("[data-audio-player]")!;
    expect(region).toHaveAttribute("hidden");
    expect(screen.queryByRole("region", { name: "Kontrole zvuka" })).not.toBeInTheDocument();

    act(() => audio.onEnded?.());
    expect(usePlayerStore.getState().currentAyahId).toBe("2:2");
  });

  it("shows its bar on every other screen, and again when the learn bar leaves", () => {
    const { container } = render(<AudioPlayer />);
    playFirst();
    const region = container.querySelector("[data-audio-player]")!;
    expect(region).not.toHaveAttribute("hidden");
    act(() => {
      leaveBar = registerLearnBar();
    });
    expect(region).toHaveAttribute("hidden");
    act(() => leaveBar());
    expect(region).not.toHaveAttribute("hidden");
  });
});

describe("AudioPlayer tells the learn bar about the wait between ayahs", () => {
  it("counts down for it, and continues when the learn bar says so", () => {
    vi.useFakeTimers();
    useSettingsStore.setState({ pauseAfterAyah: "3s" });
    render(<AudioPlayer />);
    playFirst();
    expect(getAwaiting()).toBeNull();

    act(() => audio.onEnded?.());
    expect(getAwaiting()).toEqual({ countdown: 3 });
    act(() => vi.advanceTimersByTime(1000));
    expect(getAwaiting()).toEqual({ countdown: 2 });

    act(() => continueNow());
    expect(usePlayerStore.getState().currentAyahId).toBe("2:2");
    expect(getAwaiting()).toBeNull();
  });

  it("waits without a countdown in manual mode", () => {
    useSettingsStore.setState({ pauseAfterAyah: "manual" });
    render(<AudioPlayer />);
    playFirst();
    act(() => audio.onEnded?.());
    expect(getAwaiting()).toEqual({ countdown: null });
    act(() => continueNow());
    expect(usePlayerStore.getState().currentAyahId).toBe("2:2");
  });

  it("clears the wait when another ayah is chosen meanwhile", () => {
    useSettingsStore.setState({ pauseAfterAyah: "manual" });
    render(<AudioPlayer />);
    playFirst();
    act(() => audio.onEnded?.());
    act(() => usePlayerStore.getState().goToAyah(ayahs[2]));
    expect(getAwaiting()).toBeNull();
  });

  it("takes its handler and its wait with it when it leaves", () => {
    useSettingsStore.setState({ pauseAfterAyah: "manual" });
    const { unmount } = render(<AudioPlayer />);
    playFirst();
    act(() => audio.onEnded?.());
    unmount();
    expect(getAwaiting()).toBeNull();
    act(() => continueNow());
    expect(usePlayerStore.getState().currentAyahId).toBe("2:1");
  });
});
