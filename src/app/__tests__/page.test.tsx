/**
 * @vitest-environment jsdom
 *
 * Home (Phase 4, D6). The static HTML holds both variants: the intro of a first visit and the
 * greeting with "Nastavi" of a return. The root's data-has-progress, set before the first paint
 * (themeInitScript), shows one of them; globals.css hides the other.
 */
import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import surahsData from "@/data/surahs.json";
import type { SurahSummary } from "@/types/quran";
import { useProgressStore } from "@/store/progressStore";
import Home from "../page";

vi.mock("@/lib/data", () => ({
  getAllSurahs: vi.fn(() => Promise.resolve(surahsData as SurahSummary[])),
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(path.join(HERE, "../globals.css"), "utf-8").replace(/\/\*[\s\S]*?\*\//g, "");

async function renderHome() {
  const { container } = render(await Home());
  const block = (name: string) => container.querySelector<HTMLElement>(`[data-home="${name}"]`)!;
  return { container, first: block("first"), returning: block("returning") };
}

beforeEach(() => {
  useProgressStore.setState(useProgressStore.getInitialState(), true);
  document.documentElement.removeAttribute("data-has-progress");
});
afterEach(cleanup);

describe("Home: two variants in one page", () => {
  it("has both blocks in the HTML", async () => {
    const { first, returning } = await renderHome();
    expect(first).toBeInTheDocument();
    expect(returning).toBeInTheDocument();
  });

  it("shows one of them by the root's attribute, in CSS", () => {
    expect(CSS).toMatch(/html\[data-has-progress\] \[data-home="first"\]/);
    expect(CSS).toMatch(/html:not\(\[data-has-progress\]\) \[data-home="returning"\]/);
    const rule = CSS.match(/html\[data-has-progress\] \[data-home="first"\][^{]*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/display:\s*none/);
  });

  it("first visit: keeps the headline, the sentence and the two buttons", async () => {
    const { first } = await renderHome();
    expect(within(first).getByRole("heading", { level: 1, name: "Uči Kur'an od elifa do hatme" })).toBeInTheDocument();
    expect(first).toHaveTextContent(
      "Arapski tekst, transkripcija po pravilima Rijaseta IZ BiH, Korkutov prijevod i učač Mishary Alafasy, ajet po ajet.",
    );
    const start = within(first).getByRole("link", { name: "Počni od Fatihe" });
    expect(start).toHaveAttribute("href", "/learn/1");
    expect(start).toHaveClass("bg-accent");
    expect(within(first).getByRole("link", { name: "Sve sure" })).toHaveAttribute("href", "/surahs");
  });

  it("first visit: no background image", async () => {
    const { container } = await renderHome();
    expect(container.innerHTML).not.toContain("hero-bg");
    expect(container.innerHTML).not.toMatch(/background-image/i);
  });

  it("return visit: greets and holds the Nastavi card", async () => {
    useProgressStore.setState({ lastSurahNumber: 2, lastAyahNumber: 15, lastSurahNameLatin: "Al-Baqarah", lastMode: "reader" });
    const { returning } = await renderHome();
    expect(within(returning).getByRole("heading", { level: 1, name: "Selam!" })).toBeInTheDocument();
    const card = within(returning).getByRole("region", { name: "Nastavi" });
    // Today's name, not the one stored with the position.
    expect(card).toHaveTextContent("El-Beqare, 15. ajet");
    expect(card).not.toHaveTextContent("Al-Baqarah");
    expect(within(card).getByRole("link", { name: "Nastavi čitanje" })).toHaveAttribute("href", "/surah/2?ayah=15");
  });
});

describe("Home: the rest of the page", () => {
  it("has the sections Tvoj put, Dova dana and Kratke sure, in that order, after both variants", async () => {
    const { container, first } = await renderHome();
    const headings = [...container.querySelectorAll("h2")].map((h) => h.textContent);
    expect(headings.filter((h) => h !== "Nastavi")).toEqual(["Tvoj put", "Dova dana", "Kratke sure"]);
    const path = screen.getByRole("heading", { level: 2, name: "Tvoj put" });
    expect(first.compareDocumentPosition(path)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("Tvoj put on a first visit says what the app holds, without counts", async () => {
    await renderHome();
    const section = screen.getByRole("heading", { level: 2, name: "Tvoj put" }).closest("section")!;
    const links = within(section).getAllByRole("link");
    expect(links.map((a) => a.textContent?.replace(/^\d/, ""))).toEqual([
      "Harfovi 28 harfova",
      "Tedžvid 5 lekcija",
      "Sure 114 sura",
      "Hatma 30 džuzeva",
    ]);
  });

  it("Tvoj put on a return visit counts what was done", async () => {
    useProgressStore.setState({
      lastSurahNumber: 112,
      lastAyahNumber: 4,
      surahProgressMap: {
        112: {
          surahNumber: 112,
          totalAyahs: 4,
          ayahsListened: new Set([1, 2]),
          ayahsRead: new Set([3, 4]),
          completionPercent: 50,
          lastAccessedAt: "2026-11-25T10:00:00Z",
          timeSpentMs: 0,
        },
      },
      tajwidLessonProgress: { "uvod-tajwid": { status: "completed" }, "ne-postoji-vise": { status: "completed" } },
    });
    await renderHome();
    const section = screen.getByRole("heading", { level: 2, name: "Tvoj put" }).closest("section")!;
    expect(within(section).getByRole("link", { name: "Tedžvid 1 od 5 lekcija" })).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: "Sure 1 završena" })).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: "Hatma 0 od 30 džuzeva" })).toBeInTheDocument();
  });

  it("links the short surahs to the reader", async () => {
    await renderHome();
    const section = screen.getByRole("heading", { level: 2, name: "Kratke sure" }).closest("section")!;
    expect(within(section).getByRole("link", { name: /El-Fātiḥa/ })).toHaveAttribute("href", "/surah/1");
    expect(within(section).getByRole("link", { name: /En-Nās/ })).toHaveAttribute("href", "/surah/114");
  });

  it("keeps the link to all duas", async () => {
    await renderHome();
    expect(screen.getByRole("link", { name: "Sve dove iz Kur'ana" })).toHaveAttribute("href", "/duas");
  });

  it("has no feature list, no stat tiles and no total of the Quran's ayahs", async () => {
    useProgressStore.setState({ lastSurahNumber: 1, lastAyahNumber: 1, totalListeningTimeMs: 120000, ayahsListened: 10 });
    const { container } = await renderHome();
    expect(screen.queryByRole("heading", { name: "Šta je u aplikaciji" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("overall-stats-cards")).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent("6.236");
    expect(container).not.toHaveTextContent("Selam! Počni s kratkim surama ispod.");
  });
});
