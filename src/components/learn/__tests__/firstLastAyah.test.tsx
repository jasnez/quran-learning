/**
 * @vitest-environment jsdom
 */
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LearnModeContent } from "../LearnModeContent";
import type { SurahSummary, Ayah } from "@/types/quran";
import { usePlayerStore } from "@/store/playerStore";

type PlayerState = ReturnType<typeof usePlayerStore.getState>;

const mockSurah: SurahSummary = {
  id: "1",
  surahNumber: 1,
  slug: "al-fatiha",
  nameArabic: "الفاتحة",
  nameLatin: "Al-Fatihah",
  nameBosnian: "Al-Fatiha",
  revelationType: "meccan",
  ayahCount: 2,
};

const mockAyahs: Ayah[] = [
  {
    id: "1:1",
    ayahNumber: 1,
    ayahNumberGlobal: 1,
    juz: 1,
    page: 1,
    arabicText: "بِسْمِ",
    transliteration: "Bismi",
    translationBosnian: "U ime",
    tajwidSegments: [{ text: "بِسْمِ", rule: "normal" }],
    audio: { reciterId: "x", url: "/a.mp3", durationMs: 0 },
  } as Ayah,
  {
    id: "1:2",
    ayahNumber: 2,
    ayahNumberGlobal: 2,
    juz: 1,
    page: 1,
    arabicText: "ٱلْحَمْدُ",
    transliteration: "Alhamdu",
    translationBosnian: "Hvala",
    tajwidSegments: [{ text: "ٱلْحَمْدُ", rule: "normal" }],
    audio: { reciterId: "x", url: "/b.mp3", durationMs: 0 },
  } as Ayah,
];

vi.mock("@/store/playerStore", () => ({
  usePlayerStore: vi.fn(),
}));
vi.mock("@/store/settingsStore", () => ({
  useSettingsStore: vi.fn((sel: (s: unknown) => unknown) =>
    sel({
      arabicFontSize: 28,
      showTransliteration: true,
      showTranslation: true,
      showTajwidColors: true,
      repeatMode: "off",
      toggleTransliteration: vi.fn(),
      toggleTranslation: vi.fn(),
      cycleRepeatMode: vi.fn(),
    })
  ),
}));

const mockToggleBookmark = vi.fn();
vi.mock("@/store/bookmarkStore", async (importOriginal) => ({
  hasBookmark: (await importOriginal<typeof import("@/store/bookmarkStore")>()).hasBookmark,
  useBookmarkStore: vi.fn((sel: (s: unknown) => unknown) =>
    sel({
      toggleBookmark: mockToggleBookmark,
      bookmarks: [],
    })
  ),
}));

const mockShowToast = vi.fn();
vi.mock("@/store/toastStore", () => ({
  useToastStore: vi.fn((sel: (s: unknown) => unknown) =>
    sel({
      showToast: mockShowToast,
    })
  ),
}));

const defaultPlayerState = {
  currentAyahId: "1:1" as string | null,
  isPlaying: false,
  setQueue: vi.fn(),
  setCurrentAyah: vi.fn(),
  play: vi.fn(),
  pause: vi.fn(),
  next: vi.fn(),
  previous: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  document.body.innerHTML = "";
  vi.mocked(usePlayerStore).mockImplementation((sel) =>
    sel(defaultPlayerState as unknown as PlayerState)
  );
});

describe("Learning mode first/last ayah", () => {
  it("Previous button is disabled on first ayah", async () => {
    render(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    const prev = await screen.findByRole("button", { name: /prethodni ajet|prethodni|previous/i }, { timeout: 8000 });
    expect(prev).toHaveAttribute("aria-disabled", "true");
  }, 10000);

  it("Next button is enabled when not on last ayah", async () => {
    render(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    const next = await screen.findByRole("button", { name: /sljedeći ajet|sljedeći|next/i }, { timeout: 8000 });
    expect(next).not.toHaveAttribute("aria-disabled");
  }, 10000);

  it("on last ayah Next is disabled", () => {
    vi.mocked(usePlayerStore).mockImplementation((sel) =>
      sel({ ...defaultPlayerState, currentAyahId: "1:2" } as unknown as PlayerState)
    );
    render(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    const next = screen.getByRole("button", { name: /sljedeći|next/i });
    expect(next).toHaveAttribute("aria-disabled", "true");
  });

  // A live region mounted together with its text is often not announced.
  it("has the status regions before the last ayah and puts the end message into one of them there", () => {
    const { rerender } = render(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    const regions = screen.getAllByRole("status");
    for (const region of regions) {
      expect(region).toBeEmptyDOMElement();
      expect(region).toHaveClass("sr-only");
    }
    vi.mocked(usePlayerStore).mockImplementation((sel) =>
      sel({ ...defaultPlayerState, currentAyahId: "1:2" } as unknown as PlayerState)
    );
    rerender(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    const done = screen.getByText("Sura je završena. Mašallah!");
    expect(done).toHaveAttribute("role", "status");
    expect(regions).toContain(done);
    expect(done).not.toHaveClass("sr-only");
  });

  it("when ayahs empty shows data coming soon message", () => {
    render(<LearnModeContent surah={mockSurah} ayahs={[]} />);
    expect(
      screen.getByText("Sura se nije učitala. Osvježi stranicu.")
    ).toBeInTheDocument();
  });
});

describe("Learn mode bookmark", () => {
  it("shows bookmark button for current ayah", () => {
    render(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    expect(
      screen.getByRole("button", { name: "Sačuvaj 1. ajet" })
    ).toBeInTheDocument();
  });

  it("clicking bookmark calls toggleBookmark and showToast", async () => {
    const user = userEvent.setup();
    render(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    const btn = screen.getByRole("button", { name: "Sačuvaj 1. ajet" });
    await user.click(btn);
    expect(mockToggleBookmark).toHaveBeenCalledWith(1, 1, "Al-Fatihah", "بِسْمِ", "U ime");
    expect(mockShowToast).toHaveBeenCalledWith("1. ajet je sačuvan.");
  });
});

describe("Learn mode navigation init", () => {
  it("when currentAyahId is null, on mount sets current to first ayah so Next works", () => {
    vi.mocked(usePlayerStore).mockImplementation((sel) =>
      sel({ ...defaultPlayerState, currentAyahId: null } as unknown as PlayerState)
    );
    render(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    expect(defaultPlayerState.setCurrentAyah).toHaveBeenCalledWith(mockAyahs[0]);
  });

  it("when currentAyahId is already in ayahs, does not override with first ayah", () => {
    vi.mocked(usePlayerStore).mockImplementation((sel) =>
      sel({ ...defaultPlayerState, currentAyahId: "1:2" } as unknown as PlayerState)
    );
    render(<LearnModeContent surah={mockSurah} ayahs={mockAyahs} />);
    expect(defaultPlayerState.setCurrentAyah).not.toHaveBeenCalled();
  });
});
