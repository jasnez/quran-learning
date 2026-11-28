/**
 * @vitest-environment jsdom
 *
 * /learn (Phase 4, D7): the page the "Učenje" tab always opens. "Nastavi" for whoever has a
 * stored position, "Počni od Fatihe" for whoever does not; then what there is to learn.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import surahsData from "@/data/surahs.json";
import type { SurahSummary } from "@/types/quran";
import { useProgressStore } from "@/store/progressStore";
import LearnPage, { metadata } from "../page";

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

async function renderPage() {
  const { container } = render(await LearnPage());
  const block = (name: string) => container.querySelector<HTMLElement>(`[data-home="${name}"]`)!;
  return { container, first: block("first"), returning: block("returning") };
}

beforeEach(() => {
  useProgressStore.setState(useProgressStore.getInitialState(), true);
  document.documentElement.removeAttribute("data-has-progress");
});
afterEach(cleanup);

describe("/learn", () => {
  it("is titled Učenje", async () => {
    expect(metadata.title).toBe("Učenje");
    await renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Učenje" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("with a stored position: Nastavi opens it in ayah-by-ayah learning", async () => {
    useProgressStore.setState({ lastSurahNumber: 67, lastAyahNumber: 12, lastSurahNameLatin: "Al-Mulk", lastMode: "reader" });
    const { returning } = await renderPage();
    // The card itself is the variant of a return visit.
    const card = screen.getByRole("region", { name: "Nastavi" });
    expect(card).toBe(returning);
    expect(card).toHaveTextContent("El-Mulk, 12. ajet");
    const link = within(card).getByRole("link", { name: "Nastavi učenje" });
    expect(link).toHaveAttribute("href", "/learn/67?ayah=12");
    expect(link).toHaveClass("bg-accent");
    expect(within(card).getAllByRole("link")).toHaveLength(1);
    expect(card.className).toMatch(/\bmin-h-\[/);
  });

  it("without one: Počni od Fatihe", async () => {
    const { first, returning } = await renderPage();
    const link = within(first).getByRole("link", { name: "Počni od Fatihe" });
    expect(link).toHaveAttribute("href", "/learn/1");
    expect(link).toHaveClass("bg-accent");
    expect(within(returning).queryAllByRole("link")).toHaveLength(0);
  });

  it("keeps the root's data-has-progress in step with the store, as the home page does", async () => {
    await renderPage();
    const root = document.documentElement;
    expect(root.hasAttribute("data-has-progress")).toBe(false);
    act(() => useProgressStore.setState({ lastSurahNumber: 1, lastAyahNumber: 1 }));
    expect(root.hasAttribute("data-has-progress")).toBe(true);
  });

  it("lists what there is to learn: harfovi, tajwid lessons, the names", async () => {
    await renderPage();
    expect(screen.getByRole("link", { name: "Harfovi i izgovor 28 harfova" })).toHaveAttribute("href", "/harfovi");
    expect(screen.getByRole("link", { name: "Tedžvid lekcije 5 lekcija" })).toHaveAttribute("href", "/tajwid");
    expect(screen.getByRole("link", { name: "Allahova lijepa imena 99 imena" })).toHaveAttribute("href", "/names");
  });

  it("counts the finished tajwid lessons once there are any", async () => {
    useProgressStore.setState({
      tajwidLessonProgress: { "uvod-tajwid": { status: "completed" }, "mad-duljenje": { status: "completed" } },
    });
    await renderPage();
    expect(screen.getByRole("link", { name: "Tedžvid lekcije 2 od 5 lekcija" })).toBeInTheDocument();
  });

  it("offers the four short surahs for ayah-by-ayah learning, and the whole list", async () => {
    await renderPage();
    const section = screen.getByRole("heading", { level: 2, name: "Ajet po ajet" }).closest("section")!;
    const links = within(section).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/learn/1", "/learn/112", "/learn/113", "/learn/114", "/surahs"]);
    expect(links[0]).toHaveTextContent("El-Fātiḥa");
    expect(links[0]).toHaveTextContent("7 ajeta");
    expect(links[1]).toHaveTextContent("4 ajeta");
    const arabic = within(links[0]).getByText("الفاتحة");
    expect(arabic).toHaveAttribute("lang", "ar");
    expect(arabic).toHaveAttribute("dir", "rtl");
    expect(links[4]).toHaveTextContent("Sve sure");
  });

  it("does not shout: no uppercase", async () => {
    const { container } = await renderPage();
    expect(container.innerHTML).not.toContain("uppercase");
  });
});
