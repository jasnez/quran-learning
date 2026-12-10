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
import { renderToString } from "react-dom/server";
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
const chip = (name: string) => within(group()).getByRole("radio", { name });
/** The selected style is on the radio's visible label. */
const face = (name: string) => chip(name).closest("label")!;
const rows = () => within(screen.getByRole("list", { name: "Sure" })).getAllByRole("link");

beforeEach(() => {
  useProgressStore.setState(useProgressStore.getInitialState(), true);
});
afterEach(cleanup);

describe("progress filter", () => {
  // One of four can be chosen, so they are radios: a toggle that cannot be switched off said the
  // wrong thing to a screen reader.
  it("has four radios in a group named Filter sura, and no toggle buttons", () => {
    renderPage();
    expect(within(group()).queryAllByRole("button")).toHaveLength(0);
    expect(within(group()).getAllByRole("radio").map((r) => r.closest("label")!.textContent)).toEqual([
      "Sve",
      "Započete",
      "Završene",
      "Nezapočete",
    ]);
  });

  it("shows all surahs to someone who has started none", () => {
    renderPage();
    expect(chip("Sve")).toBeChecked();
    expect(face("Sve")).toHaveClass(...SELECTED);
    expect(chip("Započete")).not.toBeChecked();
    expect(rows()).toHaveLength(114);
  });

  it("shows the started surahs first to someone who has some", () => {
    useProgressStore.setState({ surahProgressMap: { 1: entry(1, [1, 2], [3]), 112: entry(112, [1, 2, 3, 4]) } });
    renderPage();
    expect(chip("Započete")).toBeChecked();
    expect(chip("Sve")).not.toBeChecked();
    // Started and not finished: El-Fatiha (3 of 7). El-Ihlas is finished.
    expect(rows().map((a) => a.getAttribute("href"))).toEqual(["/surah/1"]);
  });

  it("keeps the reader's own choice, also when progress changes afterwards", async () => {
    const user = userEvent.setup();
    useProgressStore.setState({ surahProgressMap: { 1: entry(1, [1]) } });
    renderPage();
    await user.click(chip("Završene"));
    expect(chip("Završene")).toBeChecked();
    expect(face("Završene")).toHaveClass(...SELECTED);
    expect(chip("Započete")).not.toBeChecked();
    expect(face("Započete")).not.toHaveClass("bg-accent-wash");
    // Nothing is finished yet: words stand where the list would be, not an empty list.
    expect(screen.getByText("Još nema završenih sura.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Sure" })).toBeNull();
  });

  it("says so when nothing is started and unfinished", async () => {
    const user = userEvent.setup();
    useProgressStore.setState({ surahProgressMap: { 112: entry(112, [1, 2, 3, 4]) } });
    renderPage();
    await user.click(chip("Započete"));
    expect(screen.getByText("Nema sura koje su započete, a nisu završene.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Sure" })).toBeNull();
  });

  it("says so when every surah is started", async () => {
    const user = userEvent.setup();
    useProgressStore.setState({
      surahProgressMap: Object.fromEntries(allSurahs.map((s) => [s.surahNumber, entry(s.surahNumber, [1])])),
    });
    renderPage();
    await user.click(chip("Nezapočete"));
    expect(screen.getByText("Sve sure su započete.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Sure" })).toBeNull();
  });

  it("has no such words while the filter finds surahs", async () => {
    const user = userEvent.setup();
    useProgressStore.setState({ surahProgressMap: { 1: entry(1, [1]) } });
    renderPage();
    for (const name of ["Sve", "Započete", "Nezapočete"]) {
      await user.click(chip(name));
      expect(rows().length).toBeGreaterThan(0);
      expect(screen.queryByText(/Još nema završenih|Nema sura koje|Sve sure su započete/)).toBeNull();
    }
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

// The build cannot know the progress. If the static HTML held all 114 rows, a return visit
// would see them collapse to the started ones and the hatma jump up (layout shift 0.59 on a
// phone, measured). So the part that follows the progress is not in the static HTML; a box
// keeps its room until hydration.
describe("progress page before hydration", () => {
  const staticHtml = () => {
    const box = document.createElement("div");
    box.innerHTML = renderToString(<ProgressContent surahs={allSurahs} lessonSlugs={["uvod-tajwid"]} />);
    return box;
  };

  it("has the heading and Tvoj put, and room kept for the rest", () => {
    const html = staticHtml();
    expect(html.querySelector("h1")).toHaveTextContent("Napredak");
    expect(html.querySelector("#progress-path-heading")).toHaveTextContent("Tvoj put");
    const pending = html.querySelector("[data-progress-pending]");
    expect(pending).not.toBeNull();
    expect(pending).toHaveAttribute("aria-hidden", "true");
    expect(pending).toBeEmptyDOMElement();
  });

  it("has no surah list, no filter and no hatma yet", () => {
    const html = staticHtml();
    expect(html.querySelector('ul[aria-labelledby="progress-surahs-heading"]')).toBeNull();
    expect(html.querySelector('[aria-label="Filter sura"]')).toBeNull();
    expect(html.querySelector('ol[aria-label="Hatma"]')).toBeNull();
  });

  it("after hydration the box is gone and the rest is there", () => {
    renderPage();
    expect(document.querySelector("[data-progress-pending]")).toBeNull();
    expect(rows()).toHaveLength(114);
    expect(screen.getByRole("list", { name: "Hatma" })).toBeInTheDocument();
  });
});
