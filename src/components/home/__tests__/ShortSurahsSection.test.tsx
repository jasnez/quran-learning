/**
 * @vitest-environment jsdom
 *
 * "Kratke sure" on the home page: four list rows. Surahs that were started come first, then the
 * short ones a beginner starts with (1, 112, 113, 114).
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import surahsData from "@/data/surahs.json";
import type { SurahSummary } from "@/types/quran";
import { useProgressStore, type SurahProgress } from "@/store/progressStore";
import { ShortSurahsSection } from "../ShortSurahsSection";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const allSurahs = surahsData as SurahSummary[];

function started(surahNumber: number, listened: number[], read: number[], lastAccessedAt: string): SurahProgress {
  const totalAyahs = allSurahs.find((s) => s.surahNumber === surahNumber)!.ayahCount;
  return {
    surahNumber,
    totalAyahs,
    ayahsListened: new Set(listened),
    ayahsRead: new Set(read),
    completionPercent: (listened.length / totalAyahs) * 100,
    lastAccessedAt,
    timeSpentMs: 0,
  };
}

const rows = () => within(screen.getByRole("list")).getAllByRole("link");
const hrefs = () => rows().map((a) => a.getAttribute("href"));

beforeEach(() => {
  useProgressStore.setState(useProgressStore.getInitialState(), true);
});
afterEach(cleanup);

describe("ShortSurahsSection", () => {
  it("has the heading Kratke sure and four rows: 1, 112, 113, 114", () => {
    render(<ShortSurahsSection allSurahs={allSurahs} />);
    expect(screen.getByRole("heading", { level: 2, name: "Kratke sure" })).toBeInTheDocument();
    expect(hrefs()).toEqual(["/surah/1", "/surah/112", "/surah/113", "/surah/114"]);
  });

  it("shows each surah's name in both scripts and its ayah count", () => {
    render(<ShortSurahsSection allSurahs={allSurahs} />);
    const first = rows()[0];
    expect(first).toHaveTextContent("El-Fātiḥa");
    expect(first).toHaveTextContent("7 ajeta");
    const arabic = within(first).getByText("الفاتحة");
    expect(arabic).toHaveAttribute("lang", "ar");
    expect(arabic).toHaveAttribute("dir", "rtl");
    expect(rows()[1]).toHaveTextContent("4 ajeta");
  });

  it("puts started surahs first, the latest opened on top, then the short ones", () => {
    useProgressStore.setState({
      surahProgressMap: {
        36: started(36, [1, 2], [], "2026-11-24T10:00:00Z"),
        67: started(67, [1], [], "2026-11-25T10:00:00Z"),
      },
    });
    render(<ShortSurahsSection allSurahs={allSurahs} />);
    expect(hrefs()).toEqual(["/surah/67", "/surah/36", "/surah/1", "/surah/112"]);
  });

  it("shows at most two started surahs, and never a surah twice", () => {
    useProgressStore.setState({
      surahProgressMap: {
        1: started(1, [1, 2, 3], [], "2026-11-25T12:00:00Z"),
        36: started(36, [1], [], "2026-11-25T11:00:00Z"),
        67: started(67, [1], [], "2026-11-25T10:00:00Z"),
      },
    });
    render(<ShortSurahsSection allSurahs={allSurahs} />);
    expect(hrefs()).toEqual(["/surah/1", "/surah/36", "/surah/112", "/surah/113"]);
  });

  it("says how far a started surah is, counting read and heard ayahs together", () => {
    useProgressStore.setState({
      surahProgressMap: { 1: started(1, [1, 2], [2, 3], "2026-11-25T12:00:00Z") },
    });
    render(<ShortSurahsSection allSurahs={allSurahs} />);
    expect(rows()[0]).toHaveTextContent("Pročitano: 3 od 7 ajeta");
    expect(rows()[1]).not.toHaveTextContent("Pročitano");
  });

  it("does not list a finished surah as started", () => {
    useProgressStore.setState({
      surahProgressMap: { 108: started(108, [1, 2, 3], [], "2026-11-25T12:00:00Z") },
    });
    render(<ShortSurahsSection allSurahs={allSurahs} />);
    expect(hrefs()).toEqual(["/surah/1", "/surah/112", "/surah/113", "/surah/114"]);
  });

  it("gives every row the same minimum height, so the list does not move when progress arrives", () => {
    render(<ShortSurahsSection allSurahs={allSurahs} />);
    for (const row of rows()) expect(row).toHaveClass("min-h-14");
  });

  it("in the static HTML lists the four short surahs, whatever is stored", () => {
    useProgressStore.setState({
      surahProgressMap: { 67: started(67, [1], [], "2026-11-25T10:00:00Z") },
    });
    const html = renderToString(<ShortSurahsSection allSurahs={allSurahs} />);
    expect(html).not.toContain("/surah/67");
    expect(html).toContain("/surah/114");
  });

  it("has no percent, no bar and no badge", () => {
    useProgressStore.setState({
      surahProgressMap: { 1: started(1, [1, 2], [], "2026-11-25T12:00:00Z") },
    });
    const { container } = render(<ShortSurahsSection allSurahs={allSurahs} />);
    expect(container).not.toHaveTextContent("%");
    expect(container.innerHTML).not.toContain("rounded-full");
  });
});
