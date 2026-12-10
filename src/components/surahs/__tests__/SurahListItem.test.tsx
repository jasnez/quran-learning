/**
 * @vitest-environment jsdom
 */
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SurahListItem } from "../SurahListItem";
import { JuzListCard } from "../JuzListCard";
import { getAllJuz } from "@/lib/data/juzUtils";
import type { SurahSummary } from "@/types/quran";

const mockSurah: SurahSummary = {
  id: "1",
  surahNumber: 1,
  slug: "al-fatiha",
  nameArabic: "الفاتحة",
  nameLatin: "Al-Fatihah",
  nameBosnian: "Al-Fatiha",
  revelationType: "meccan",
  ayahCount: 7,
};

const mockGetSurahProgress = vi.fn();
vi.mock("@/store/progressStore", () => ({
  // surahProgressMap[n] answers with mockGetSurahProgress(n).
  useProgressStore: vi.fn((selector: (s: { surahProgressMap: Record<number, unknown> }) => unknown) =>
    selector({ surahProgressMap: new Proxy({}, { get: (_map, key) => mockGetSurahProgress(Number(key)) }) })
  ),
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

afterEach(cleanup);

beforeEach(() => {
  mockGetSurahProgress.mockReturnValue(undefined);
});

describe("SurahListItem", () => {
  it("counts ayahs with the right plural form", () => {
    const first = render(<SurahListItem surah={{ ...mockSurah, ayahCount: 21 }} />);
    expect(screen.getByText(/· 21 ajet$/)).toBeInTheDocument();
    first.unmount();
    render(<SurahListItem surah={{ ...mockSurah, ayahCount: 4 }} />);
    expect(screen.getByText(/· 4 ajeta$/)).toBeInTheDocument();
  });

  it("renders surah name and link to reader", () => {
    render(<SurahListItem surah={mockSurah} />);
    const link = screen.getByRole("link", { name: /al-fatihah/i });
    expect(link).toHaveAttribute("href", "/surah/1");
  });

  it("shows no progress bar when progress is 0%", () => {
    mockGetSurahProgress.mockReturnValue(undefined);
    const { container } = render(<SurahListItem surah={mockSurah} />);
    const progressBars = container.querySelectorAll('[aria-label*="preslušano"]');
    expect(progressBars.length).toBe(0);
    expect(screen.queryByText(/završeno/i)).not.toBeInTheDocument();
  });

  it("shows progress bar and percent when 1-99%", () => {
    mockGetSurahProgress.mockReturnValue({
      surahNumber: 1,
      totalAyahs: 7,
      ayahsListened: new Set([1, 2, 3]),
      ayahsRead: new Set([]),
      completionPercent: 42,
      lastAccessedAt: "",
      timeSpentMs: 0,
    });
    const { container } = render(<SurahListItem surah={mockSurah} />);
    // 3 of 7 is 42.9 %: rounded down.
    expect(screen.getByText("42%")).toBeInTheDocument();
    const bar = container.querySelector(".bg-accent");
    expect(bar).toBeInTheDocument();
    expect(screen.queryByLabelText(/završeno/i)).not.toBeInTheDocument();
  });

  it("shows Završeno badge when 100%", () => {
    mockGetSurahProgress.mockReturnValue({
      surahNumber: 1,
      totalAyahs: 7,
      ayahsListened: new Set([1, 2, 3, 4, 5, 6, 7]),
      ayahsRead: new Set([]),
      completionPercent: 100,
      lastAccessedAt: "",
      timeSpentMs: 0,
    });
    const { container } = render(<SurahListItem surah={mockSurah} />);
    // The text is for screen readers (no aria-label on a plain span); the icon stays hidden.
    expect(screen.getByText("Završeno")).toHaveClass("sr-only");
    expect(container.querySelector("[aria-label]")).toBeNull();
    // The same mark as on the progress page: a check in the success color, no wash behind it.
    const mark = screen.getByText("Završeno").parentElement!;
    expect(mark).toHaveClass("text-success-text");
    expect(mark.className).not.toMatch(/bg-accent-wash/);
  });

  it("names the percent with sr-only text, not an aria-label", () => {
    mockGetSurahProgress.mockReturnValue({
      surahNumber: 1,
      totalAyahs: 7,
      ayahsListened: new Set([1, 2, 3]),
      ayahsRead: new Set([]),
      completionPercent: 42,
      lastAccessedAt: "",
      timeSpentMs: 0,
    });
    const { container } = render(<SurahListItem surah={mockSurah} />);
    expect(screen.getByText("42%")).toBeInTheDocument();
    // Reading counts too, so the word is not "preslušano".
    expect(screen.getByText("pređeno", { exact: false })).toHaveClass("sr-only");
    expect(container.querySelector("[aria-label]")).toBeNull();
  });
});

// The same rule as on the progress page (ayahsDone): an ayah counts when it was read or heard,
// and a surah is finished when every ayah counts.
describe("SurahListItem: what counts as done", () => {
  const progress = (listened: number[], read: number[], totalAyahs = 7) => ({
    surahNumber: 1,
    totalAyahs,
    ayahsListened: new Set(listened),
    ayahsRead: new Set(read),
    completionPercent: 0,
    lastAccessedAt: "",
    timeSpentMs: 0,
  });
  const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

  it("marks a surah read to the end without sound as finished", () => {
    mockGetSurahProgress.mockReturnValue(progress([], upTo(7)));
    render(<SurahListItem surah={mockSurah} />);
    expect(screen.getByText("Završeno")).toBeInTheDocument();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it("counts read and heard ayahs together, each once", () => {
    mockGetSurahProgress.mockReturnValue(progress([1, 2], [2, 3]));
    render(<SurahListItem surah={mockSurah} />);
    expect(screen.getByText("42%")).toBeInTheDocument();
  });

  it("does not call 285 of 286 ayahs finished", () => {
    mockGetSurahProgress.mockReturnValue(progress(upTo(285), [], 286));
    render(<SurahListItem surah={{ ...mockSurah, ayahCount: 286 }} />);
    expect(screen.getByText("99%")).toBeInTheDocument();
    expect(screen.queryByText("Završeno")).toBeNull();
  });

  it("shows a started surah with at least 1 %", () => {
    mockGetSurahProgress.mockReturnValue(progress([1], [], 286));
    render(<SurahListItem surah={{ ...mockSurah, ayahCount: 286 }} />);
    expect(screen.getByText("1%")).toBeInTheDocument();
  });

  it("works with progress stored before reading was tracked", () => {
    const old = progress([1, 2, 3], []) as Partial<ReturnType<typeof progress>>;
    delete old.ayahsRead;
    mockGetSurahProgress.mockReturnValue(old);
    render(<SurahListItem surah={mockSurah} />);
    expect(screen.getByText("42%")).toBeInTheDocument();
  });
});

describe("JuzListCard", () => {
  it.each([
    [2, "1 sura"],
    [1, "2 sure"],
    [30, "37 sura"],
  ])("juz %i counts its surahs as %s", (n, expected) => {
    render(<JuzListCard juz={getAllJuz().find((j) => j.juz === n)!} allSurahs={[mockSurah]} />);
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it("names the percent with sr-only text, not an aria-label", () => {
    mockGetSurahProgress.mockReturnValue({
      surahNumber: 1,
      totalAyahs: 7,
      ayahsListened: new Set([1, 2, 3, 4, 5, 6, 7]),
      ayahsRead: new Set([]),
      completionPercent: 100,
      lastAccessedAt: "",
      timeSpentMs: 0,
    });
    const { container } = render(<JuzListCard juz={getAllJuz()[0]} allSurahs={[mockSurah]} />);
    expect(screen.getByText(/^\d+%$/)).toBeInTheDocument();
    // Reading counts too, so the word is not "preslušano".
    expect(screen.getByText("pređeno", { exact: false })).toHaveClass("sr-only");
    expect(container.querySelector("[aria-label]")).toBeNull();
  });

  it("counts ayahs that were read without sound", () => {
    mockGetSurahProgress.mockImplementation((n: number) =>
      n === 1
        ? {
            surahNumber: 1,
            totalAyahs: 7,
            ayahsListened: new Set([]),
            ayahsRead: new Set([1, 2, 3, 4, 5, 6, 7]),
            completionPercent: 0,
            lastAccessedAt: "",
            timeSpentMs: 0,
          }
        : undefined,
    );
    // Juz 1: El-Fatiha (7) and El-Bekare 1-141; 7 of 148 is 4.7 %, rounded down.
    render(
      <JuzListCard
        juz={getAllJuz()[0]}
        allSurahs={[mockSurah, { ...mockSurah, id: "2", surahNumber: 2, ayahCount: 286 }]}
      />,
    );
    expect(screen.getByText("4%")).toBeInTheDocument();
  });
});
