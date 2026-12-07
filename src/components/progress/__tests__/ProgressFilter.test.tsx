/**
 * @vitest-environment jsdom
 *
 * The surah filter on the progress page: four chips in a named group. The chosen one is a
 * pressed toggle with the app's one selected style. Someone who has started surahs sees those
 * first ("Započete"); someone who has not sees all.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import surahs from "@/data/surahs.json";
import type { SurahSummary } from "@/types/quran";
import { useProgressStore, type SurahProgress } from "@/store/progressStore";
import { ProgressContent } from "../ProgressContent";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const SELECTED = ["border-accent-text", "bg-accent-wash", "text-accent-text"];
const allSurahs = surahs as SurahSummary[];

function entry(surahNumber: number, listened: number[], read: number[] = []): SurahProgress {
  return {
    surahNumber,
    totalAyahs: allSurahs.find((s) => s.surahNumber === surahNumber)!.ayahCount,
    ayahsListened: new Set(listened),
    ayahsRead: new Set(read),
    completionPercent: 0,
    lastAccessedAt: "2026-11-25T10:00:00Z",
    timeSpentMs: 0,
  };
}

const renderPage = () => render(<ProgressContent surahs={allSurahs} lessonSlugs={["uvod-tajwid"]} />);
const group = () => screen.getByRole("group", { name: "Filter sura" });
const chip = (name: string) => within(group()).getByRole("button", { name });
const rows = () => within(screen.getByRole("list", { name: "Sure" })).getAllByRole("link");

beforeEach(() => {
  useProgressStore.setState(useProgressStore.getInitialState(), true);
});
afterEach(cleanup);

describe("progress filter", () => {
  it("has four chips in a group named Filter sura", () => {
    renderPage();
    expect(within(group()).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Sve",
      "Započete",
      "Završene",
      "Nezapočete",
    ]);
  });

  it("shows all surahs to someone who has started none", () => {
    renderPage();
    expect(chip("Sve")).toHaveAttribute("aria-pressed", "true");
    expect(chip("Sve")).toHaveClass(...SELECTED);
    expect(chip("Započete")).toHaveAttribute("aria-pressed", "false");
    expect(rows()).toHaveLength(114);
  });

  it("shows the started surahs first to someone who has some", () => {
    useProgressStore.setState({ surahProgressMap: { 1: entry(1, [1, 2], [3]), 112: entry(112, [1, 2, 3, 4]) } });
    renderPage();
    expect(chip("Započete")).toHaveAttribute("aria-pressed", "true");
    expect(chip("Sve")).toHaveAttribute("aria-pressed", "false");
    // Started and not finished: El-Fatiha (3 of 7). El-Ihlas is finished.
    expect(rows().map((a) => a.getAttribute("href"))).toEqual(["/surah/1"]);
  });

  it("keeps the reader's own choice, also when progress changes afterwards", async () => {
    const user = userEvent.setup();
    useProgressStore.setState({ surahProgressMap: { 1: entry(1, [1]) } });
    renderPage();
    await user.click(chip("Završene"));
    expect(chip("Završene")).toHaveAttribute("aria-pressed", "true");
    expect(chip("Završene")).toHaveClass(...SELECTED);
    expect(chip("Započete")).toHaveAttribute("aria-pressed", "false");
    expect(chip("Započete")).not.toHaveClass("bg-accent-wash");
    // Nothing is finished yet: the list is there and empty (as before this change).
    expect(within(screen.getByRole("list", { name: "Sure" })).queryAllByRole("link")).toHaveLength(0);
  });

  it("filters by what was read or heard, together", async () => {
    const user = userEvent.setup();
    useProgressStore.setState({
      surahProgressMap: { 112: entry(112, [1, 2], [3, 4]), 113: entry(113, [1]) },
    });
    renderPage();
    await user.click(chip("Završene"));
    expect(rows().map((a) => a.getAttribute("href"))).toEqual(["/surah/112"]);
    await user.click(chip("Nezapočete"));
    expect(rows()).toHaveLength(112);
    await user.click(chip("Sve"));
    expect(rows()).toHaveLength(114);
  });
});
