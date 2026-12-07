/**
 * @vitest-environment jsdom
 *
 * "Hatma" on the progress page (Phase 4, D9): thirty cells, one per juz, each a link. The state
 * of a juz is in the link's name for screen readers and in the cell's shape for the eye, never
 * in color alone.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import surahs from "@/data/surahs.json";
import type { ProgressMap } from "@/lib/progress/path";
import { HatmaGrid } from "../HatmaGrid";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const whole = (surah: number) => ({ ayahsListened: range(1, surahs.find((s) => s.surahNumber === surah)!.ayahCount) });
/** Juz 30 finished (surahs 78-114), juz 1 started (El-Fatiha 1-3). */
const map: ProgressMap = {
  ...Object.fromEntries(range(78, 114).map((n) => [n, whole(n)])),
  1: { ayahsRead: [1, 2, 3] },
};

const cells = () => within(screen.getByRole("list", { name: "Hatma" })).getAllByRole("link");

describe("HatmaGrid", () => {
  it("is a named list of thirty links, one per juz, in order", () => {
    render(<HatmaGrid map={{}} />);
    expect(cells()).toHaveLength(30);
    expect(cells().map((a) => a.getAttribute("href"))).toEqual(range(1, 30).map((n) => `/juz/${n}`));
    expect(within(screen.getByRole("list", { name: "Hatma" })).getAllByRole("listitem")).toHaveLength(30);
  });

  it("names every cell with its juz and its state, in words", () => {
    render(<HatmaGrid map={map} />);
    expect(screen.getByRole("link", { name: "1. džuz, u toku" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "2. džuz, nije započet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "30. džuz, završen" })).toBeInTheDocument();
  });

  it("shows the number to the eye and keeps the words for screen readers", () => {
    render(<HatmaGrid map={map} />);
    const cell = screen.getByRole("link", { name: "2. džuz, nije započet" });
    expect(within(cell).getByText("2")).toHaveAttribute("aria-hidden", "true");
    expect(within(cell).getByText("2. džuz, nije započet")).toHaveClass("sr-only");
  });

  it("draws the three states by shape: plain border, gold border, gold border with a wash and a check", () => {
    render(<HatmaGrid map={map} />);
    const none = screen.getByRole("link", { name: "2. džuz, nije započet" });
    expect(none).toHaveClass("border", "border-line-strong");
    expect(none).not.toHaveClass("border-gold");
    expect(none.querySelector("svg")).toBeNull();

    const started = screen.getByRole("link", { name: "1. džuz, u toku" });
    expect(started).toHaveClass("border-2", "border-gold");
    expect(started).not.toHaveClass("bg-gold/20");
    expect(started.querySelector("svg")).toBeNull();

    const done = screen.getByRole("link", { name: "30. džuz, završen" });
    expect(done).toHaveClass("border-2", "border-gold", "bg-gold/20");
    expect(done.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the number in ink on every state, and every cell at least 44 px", () => {
    render(<HatmaGrid map={map} />);
    for (const cell of cells()) {
      expect(cell).toHaveClass("text-ink", "min-h-11");
    }
  });

  it("does not shout: no uppercase", () => {
    const { container } = render(<HatmaGrid map={map} />);
    expect(container.innerHTML).not.toContain("uppercase");
  });
});
