/**
 * @vitest-environment jsdom
 *
 * "Nastavi" on the home page (Phase 4, D6): one primary button that continues in the mode last
 * used; the other mode is a quiet link. The card keeps its height before its text arrives, and it
 * keeps the root's data-has-progress in step with the store.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { useProgressStore } from "@/store/progressStore";
import { ContinueCard } from "../ContinueCard";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const NOW = Date.parse("2026-11-25T12:00:00Z");
const position = (mode: "reader" | "learning") =>
  useProgressStore.setState({
    lastSurahNumber: 67,
    lastAyahNumber: 12,
    // Stored before the Pravila names: the card shows today's name.
    lastSurahNameLatin: "Al-Mulk",
    lastMode: mode,
    timestamp: new Date(NOW - 3 * 60 * 60_000).toISOString(),
  });

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  useProgressStore.setState(useProgressStore.getInitialState(), true);
  document.documentElement.removeAttribute("data-has-progress");
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ContinueCard", () => {
  it("after reading: continues in the reader, with learning as the quiet link", () => {
    position("reader");
    render(<ContinueCard />);
    expect(screen.getByRole("heading", { level: 2, name: "Nastavi" })).toBeInTheDocument();
    expect(screen.getByText("El-Mulk, 12. ajet")).toBeInTheDocument();
    expect(screen.getByText("Čitanje, prije 3 sata")).toBeInTheDocument();
    const primary = screen.getByRole("link", { name: "Nastavi čitanje" });
    expect(primary).toHaveAttribute("href", "/surah/67?ayah=12");
    expect(primary).toHaveClass("bg-accent");
    const quiet = screen.getByRole("link", { name: "Uči ajet po ajet" });
    expect(quiet).toHaveAttribute("href", "/learn/67?ayah=12");
    expect(quiet).not.toHaveClass("bg-accent");
    expect(screen.getAllByRole("link")).toHaveLength(2);
  });

  it("after learning: continues in learning, with the reader as the quiet link", () => {
    position("learning");
    render(<ContinueCard />);
    expect(screen.getByText("Učenje, prije 3 sata")).toBeInTheDocument();
    const primary = screen.getByRole("link", { name: "Nastavi učenje" });
    expect(primary).toHaveAttribute("href", "/learn/67?ayah=12");
    expect(primary).toHaveClass("bg-accent");
    const quiet = screen.getByRole("link", { name: "Otvori u čitaču" });
    expect(quiet).toHaveAttribute("href", "/surah/67?ayah=12");
    expect(quiet).not.toHaveClass("bg-accent");
  });

  it("names the section by its heading and keeps a fixed minimum height", () => {
    position("reader");
    render(<ContinueCard />);
    const card = screen.getByRole("region", { name: "Nastavi" });
    expect(card.className).toMatch(/\bmin-h-\[/);
  });

  it("in the static HTML has the heading and the same height, and no position yet", () => {
    position("reader");
    const html = renderToString(<ContinueCard />);
    expect(html).toContain("Nastavi");
    expect(html).toMatch(/min-h-\[/);
    expect(html).not.toContain("El-Mulk");
    expect(html).not.toContain("href=");
  });

  it("shows no links when nothing is stored", () => {
    render(<ContinueCard />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("sets data-has-progress on the root when a position is stored, and removes it when it is gone", () => {
    const root = document.documentElement;
    render(<ContinueCard />);
    expect(root.hasAttribute("data-has-progress")).toBe(false);
    act(() => position("reader"));
    expect(root.hasAttribute("data-has-progress")).toBe(true);
    act(() => useProgressStore.setState(useProgressStore.getInitialState(), true));
    expect(root.hasAttribute("data-has-progress")).toBe(false);
  });

  it("has no stat tiles and no total of the Quran's ayahs", () => {
    position("reader");
    useProgressStore.setState({ totalListeningTimeMs: 125000, ayahsListened: 10 });
    const { container } = render(<ContinueCard />);
    expect(container).not.toHaveTextContent("6.236");
    expect(container).not.toHaveTextContent("Vrijeme slušanja");
  });
});
