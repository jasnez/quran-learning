/**
 * @vitest-environment jsdom
 *
 * /progress (Phase 4, D9): the path, one line of totals, the surahs as list rows, and the hatma
 * as thirty cells. Reading and listening count together; nothing new is stored.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import surahsData from "@/data/surahs.json";
import type { SurahSummary } from "@/types/quran";
import { useProgressStore, type SurahProgress } from "@/store/progressStore";
import ProgressPage from "../page";

const allSurahs = surahsData as SurahSummary[];

vi.mock("@/lib/data", () => ({
  getAllSurahs: vi.fn(() => Promise.resolve(surahsData as SurahSummary[])),
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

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

/** El-Fatiha finished (5 heard, 2 read), El-Beqare started (2 heard, 1 of them also read). */
function seed() {
  useProgressStore.setState({
    lastSurahNumber: 2,
    lastAyahNumber: 2,
    totalListeningTimeMs: 12 * 60_000,
    surahProgressMap: { 1: entry(1, [1, 2, 3, 4, 5], [6, 7]), 2: entry(2, [1, 2], [2, 3, 4, 5, 6, 7, 8]) },
  });
}

async function renderPage() {
  return render(await ProgressPage());
}

beforeEach(() => {
  useProgressStore.setState(useProgressStore.getInitialState(), true);
});
afterEach(cleanup);

describe("Progress page", () => {
  it("has the heading Napredak", async () => {
    await renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Napredak" })).toBeInTheDocument();
  });

  it("goes: heading, Tvoj put, the totals, the surahs, the hatma", async () => {
    seed();
    const { container } = await renderPage();
    const order = [
      screen.getByRole("heading", { level: 1, name: "Napredak" }),
      screen.getByRole("heading", { level: 2, name: "Tvoj put" }),
      container.querySelector("[data-progress-totals]")!,
      screen.getByRole("heading", { level: 2, name: "Sure" }),
      screen.getByRole("heading", { level: 2, name: "Hatma" }),
    ];
    for (let i = 1; i < order.length; i += 1) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("shows Tvoj put with what was done", async () => {
    seed();
    await renderPage();
    const section = screen.getByRole("heading", { level: 2, name: "Tvoj put" }).closest("section")!;
    expect(within(section).getByRole("link", { name: "Sure 1 završena" })).toHaveAttribute("href", "/progress");
    expect(within(section).getAllByRole("link")).toHaveLength(4);
  });

  it("says the totals in one line, with read and heard ayahs counted together", async () => {
    seed();
    const { container } = await renderPage();
    const totals = container.querySelector("[data-progress-totals]")!;
    expect(totals.tagName).toBe("P");
    // 7 of El-Fatiha, and ayahs 1-8 of El-Beqare (2 heard, 7 read, one of them both).
    expect(totals).toHaveTextContent("Započete sure: 2 · Ajeti: 15 · Slušanje: 12 min");
    const dots = [...totals.querySelectorAll("[aria-hidden='true']")].filter((el) => el.textContent?.trim() === "·");
    expect(dots).toHaveLength(2);
  });

  it("shows no totals to someone who has done nothing yet", async () => {
    const { container } = await renderPage();
    expect(container.querySelector("[data-progress-totals]")).toBeNull();
  });

  it("has no stat tiles and no total of the Quran's ayahs", async () => {
    seed();
    const { container } = await renderPage();
    expect(container).not.toHaveTextContent("6.236");
    expect(container).not.toHaveTextContent("Od cijelog Kur'ana");
    expect(container).not.toHaveTextContent("Preslušani ajeti");
    expect(container.innerHTML).not.toContain("uppercase");
    expect(container).not.toHaveTextContent("%");
  });

  it("has the sort select, named by its label", async () => {
    await renderPage();
    const select = screen.getByRole("combobox", { name: "Redoslijed" });
    expect(select).not.toHaveAttribute("aria-label");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Po redu u Kur'anu",
      "Po napretku",
      "Nedavno otvorene",
    ]);
  });

  it("lists the surahs as rows that open the reader, not as cards", async () => {
    const user = userEvent.setup();
    seed();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Sve" }));
    const list = screen.getByRole("list", { name: "Sure" });
    const rows = within(list).getAllByRole("link");
    expect(rows).toHaveLength(114);
    expect(rows[0]).toHaveAttribute("href", "/surah/1");
    expect(rows[0]).toHaveTextContent("El-Fātiḥa");
    expect(rows[0]).toHaveClass("border-t", "min-h-14");
    expect(rows[0].className.split(" ")).not.toContain("rounded-xl");
    expect(rows[0].className.split(" ")).not.toContain("bg-surface");
    expect(rows[1]).toHaveAttribute("href", "/surah/2");
  });

  it("says how far each surah is from the union, and marks a finished one in words and with a check", async () => {
    const user = userEvent.setup();
    seed();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Sve" }));
    const rows = within(screen.getByRole("list", { name: "Sure" })).getAllByRole("link");
    expect(rows[0]).toHaveTextContent("7 od 7 ajeta");
    const done = within(rows[0]).getByText("Završeno");
    expect(done.closest("[data-surah-done]")).toHaveClass("text-success-text");
    expect(done.closest("[data-surah-done]")!.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(rows[1]).toHaveTextContent("8 od 286 ajeta");
    expect(within(rows[1]).queryByText("Završeno")).not.toBeInTheDocument();
    expect(rows[2]).toHaveTextContent("0 od 200 ajeta");
  });

  it("sorts by progress when asked", async () => {
    const user = userEvent.setup();
    seed();
    await renderPage();
    await user.click(screen.getByRole("button", { name: "Sve" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Redoslijed" }), "Po napretku");
    const rows = within(screen.getByRole("list", { name: "Sure" })).getAllByRole("link");
    expect(rows.slice(0, 2).map((a) => a.getAttribute("href"))).toEqual(["/surah/1", "/surah/2"]);
  });

  it("ends with the hatma: thirty juz, each a link with its state", async () => {
    seed();
    await renderPage();
    const hatma = screen.getByRole("list", { name: "Hatma" });
    expect(within(hatma).getAllByRole("link")).toHaveLength(30);
    expect(within(hatma).getByRole("link", { name: "1. džuz, u toku" })).toHaveAttribute("href", "/juz/1");
    expect(within(hatma).getByRole("link", { name: "30. džuz, nije započet" })).toBeInTheDocument();
  });
});
