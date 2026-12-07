/**
 * @vitest-environment jsdom
 *
 * The learning screen (Phase 4, D8): the ayah and nothing above it. The surah's name and the
 * ayah counter are in the app header; the controls are in one bar at the bottom; the
 * neighbouring surahs come only after the last ayah, and nothing navigates on its own.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Ayah, SurahSummary } from "@/types/quran";
import { usePlayerStore } from "@/store/playerStore";
import { useProgressStore } from "@/store/progressStore";
import { useReaderPositionStore } from "@/store/readerPositionStore";
import { useSettingsStore } from "@/store/settingsStore";
import { LearnModeContent } from "../LearnModeContent";

const url = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(url.search),
}));
vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/audio/audioManager", () => ({
  play: () => Promise.resolve(),
  pause: () => {},
  seek: () => {},
}));

const surah: SurahSummary = {
  id: "67",
  surahNumber: 67,
  slug: "al-mulk",
  nameArabic: "الملك",
  nameLatin: "El-Mulk",
  nameBosnian: "Vlast",
  revelationType: "meccan",
  ayahCount: 3,
};

const ayah = (n: number): Ayah =>
  ({
    id: `67:${n}`,
    ayahNumber: n,
    ayahNumberGlobal: 5241 + n,
    juz: 29,
    page: 562,
    arabicText: `arabic-${n}`,
    transliteration: `latin-${n}`,
    translationBosnian: `prijevod-${n}`,
    tajwidSegments: [{ text: `arabic-${n}`, rule: "normal" }],
    audio: { reciterId: "mishary-alafasy", url: "", durationMs: 0 },
  }) as Ayah;

const ayahs = [ayah(1), ayah(2), ayah(3)];
const prev = { surahNumber: 66, nameLatin: "Et-Taḥrīm" };
const next = { surahNumber: 68, nameLatin: "El-Qalem" };

function renderLearn(search = "") {
  url.search = search;
  return render(<LearnModeContent surah={surah} ayahs={ayahs} prevSurah={prev} nextSurah={next} />);
}

beforeEach(() => {
  usePlayerStore.setState(usePlayerStore.getInitialState(), true);
  useProgressStore.setState(useProgressStore.getInitialState(), true);
  useSettingsStore.setState(useSettingsStore.getInitialState(), true);
  useReaderPositionStore.setState({ ayahNumber: 1 });
});
afterEach(cleanup);

describe("learning screen: the ayah first", () => {
  it("has no surah links and no header of its own above the ayah", () => {
    const { container } = renderLearn();
    expect(screen.queryByRole("navigation", { name: "Navigacija između sura" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Prethodna sura|Sljedeća sura/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Zatvori učenje" })).not.toBeInTheDocument();
    expect(container.querySelector("header")).toBeNull();
    // The surah's name is in the app header; here only as the page's heading for screen readers.
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveTextContent("Učenje: El-Mulk");
    expect(h1).toHaveClass("sr-only");
  });

  it("shows the ayah as text, not as a card: centered Arabic with the rosette, then the Latin lines", () => {
    renderLearn("ayah=2");
    const article = screen.getByRole("article", { name: "2. ajet" });
    expect(article.className).not.toMatch(/rounded-2xl|border/);
    const arabic = within(article).getByText("arabic-2").closest("p")!;
    expect(arabic).toHaveClass("text-center");
    expect(arabic).toHaveAttribute("lang", "ar");
    const rosette = arabic.querySelector("[data-rosette]")!;
    expect(rosette).toHaveTextContent("2");
    expect(within(article).getByText("latin-2")).toHaveClass("text-center");
    expect(within(article).getByText("prijevod-2")).toHaveClass("text-center");
  });

  it("hides the Latin lines with their options", () => {
    useSettingsStore.setState({ showTransliteration: false, showTranslation: false });
    renderLearn();
    expect(screen.queryByText("latin-1")).not.toBeInTheDocument();
    expect(screen.queryByText("prijevod-1")).not.toBeInTheDocument();
  });

  it("holds the controls in the learn bar, once", () => {
    renderLearn();
    const bar = screen.getByRole("region", { name: "Kontrole učenja" });
    expect(within(bar).getByRole("button", { name: "Pusti ajet" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Sljedeći ajet" })).toHaveLength(1);
  });
});

describe("learning screen: the header's counter", () => {
  it("tells the header which ayah is being learned", async () => {
    const user = userEvent.setup();
    renderLearn("ayah=2");
    expect(useReaderPositionStore.getState().ayahNumber).toBe(2);
    await user.click(screen.getByRole("button", { name: "Sljedeći ajet" }));
    expect(useReaderPositionStore.getState().ayahNumber).toBe(3);
  });

  it("announces the move to a screen reader, in words", async () => {
    const user = userEvent.setup();
    renderLearn();
    const live = screen.getByText("Ajet 1 od 3");
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toHaveClass("sr-only");
    await user.click(screen.getByRole("button", { name: "Sljedeći ajet" }));
    expect(live).toHaveTextContent("Ajet 2 od 3");
  });
});

describe("learning screen: the end of a surah", () => {
  it("before the last ayah has the status region, empty, and no neighbours", () => {
    renderLearn();
    expect(screen.queryByText("Sura je završena. Mašallah!")).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Susjedne sure" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("status").length).toBeGreaterThanOrEqual(1);
  });

  it("at the last ayah says so and offers the neighbouring surahs in learning", () => {
    renderLearn("ayah=3");
    expect(screen.getByText("Sura je završena. Mašallah!")).toHaveAttribute("role", "status");
    const nav = screen.getByRole("navigation", { name: "Susjedne sure" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/learn/66", "/learn/68", "/surahs"]);
    expect(links[0]).toHaveTextContent("Prethodna sura");
    expect(links[0]).toHaveTextContent("Et-Taḥrīm");
    expect(links[1]).toHaveTextContent("Sljedeća sura");
    expect(links[1]).toHaveTextContent("El-Qalem");
    expect(links[2]).toHaveTextContent("Sve sure");
  });

  it("stays on the last ayah: nothing navigates on its own", () => {
    renderLearn("ayah=3");
    act(() => usePlayerStore.setState({ isPlaying: false }));
    expect(usePlayerStore.getState().currentAyahId).toBe("67:3");
    expect(screen.getByRole("button", { name: "Sljedeći ajet" })).toHaveAttribute("aria-disabled", "true");
  });
});
