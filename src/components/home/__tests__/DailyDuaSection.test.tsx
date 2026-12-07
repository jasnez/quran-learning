/**
 * @vitest-environment jsdom
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { DailyDuaSection } from "../DailyDuaSection";
import { getDailyDua } from "@/lib/duas/dailyDua";

vi.mock("@/lib/duas/dailyDua", () => ({
  getDailyDua: vi.fn(() => ({
    id: "2:201",
    surahNumber: 2,
    ayahNumber: 201,
    arabic: "رَبَّنَا آتِنَا",
    transliteration: "Rabbana atina",
    translationBosnian: "Gospodaru naš, daj nam dobro.",
    category: "rabbana",
  })),
}));

// Two ayahs of one dua: 23:98 alone starts mid-sentence (QA P2-8).
vi.mock("@/lib/duas/data", () => ({
  QURANIC_DUAS: [
    { id: "23:97", surahNumber: 23, ayahNumber: 97, arabic: "a", transliteration: "a", translationBosnian: "i reci: \"Tebi se ja", category: "rabbana" },
    { id: "23:98", surahNumber: 23, ayahNumber: 98, arabic: "b", transliteration: "b", translationBosnian: "i Tebi se\"", category: "rabbana" },
  ],
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>,
}));

afterEach(cleanup);

describe("DailyDuaSection", () => {
  it("renders a heading for daily dua", () => {
    render(<DailyDuaSection />);
    expect(
      screen.getByRole("heading", { name: /dova\s+dana|daily\s+dua/i })
    ).toBeInTheDocument();
  });

  it("shows the daily dua translation or Arabic", () => {
    render(<DailyDuaSection />);
    const els = screen.getAllByText(/Gospodaru naš, daj nam dobro/i);
    expect(els.length).toBeGreaterThanOrEqual(1);
  });

  it("shows citation Kur'an surah:ayah", () => {
    render(<DailyDuaSection />);
    const els = screen.getAllByText(/Kur'an\s+2:201/i);
    expect(els.length).toBeGreaterThanOrEqual(1);
  });

  it("says it is one dua a day, and the link to all duas has no arrow", () => {
    render(<DailyDuaSection />);
    expect(screen.getByText("Svaki dan jedna dova iz Kur'ana.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sve dove iz Kur'ana" })).toHaveAttribute("href", "/duas");
  });

  it("includes link to full duas page", () => {
    render(<DailyDuaSection />);
    const links = screen.getAllByRole("link").filter((l) => l.getAttribute("href") === "/duas");
    expect(links.length).toBeGreaterThanOrEqual(1);
  });

  it("picks from the same whole duas as the duas page, not from single ayahs", () => {
    render(<DailyDuaSection />);
    expect(vi.mocked(getDailyDua)).toHaveBeenCalledWith([
      expect.objectContaining({ id: "23:97-98", ayahNumber: 97, ayahEnd: 98 }),
    ]);
  });
});

// The dua of the day is picked on the client, and its height is not known before. The static
// HTML holds a placeholder tall enough that nothing under it is on the first screen, so the
// rest of the home page does not jump when the dua arrives (measured in tests/e2e/home.spec.ts).
describe("DailyDuaSection placeholder", () => {
  it("is in the static HTML, tall, and hidden from screen readers", () => {
    const html = renderToString(<DailyDuaSection />);
    const box = document.createElement("div");
    box.innerHTML = html;
    const placeholder = box.querySelector('[data-testid="daily-dua-placeholder"]')!;
    expect(placeholder).toHaveClass("min-h-[24rem]", "rounded-card");
    expect(placeholder).toHaveAttribute("aria-hidden", "true");
    expect(box.querySelector("article")).toBeNull();
  });
});
