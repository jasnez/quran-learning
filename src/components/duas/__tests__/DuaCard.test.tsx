/**
 * @vitest-environment jsdom
 */
import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DuaCard } from "../DuaCard";
import type { QuranicDua } from "@/types/duas";

const playAyahIdsSpy = vi.fn();

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>,
}));

vi.mock("@/store/playerStore", () => ({
  usePlayerStore: Object.assign(vi.fn(), {
    getState: () => ({ playAyahIds: playAyahIdsSpy }),
  }),
}));

beforeEach(() => {
  cleanup();
  playAyahIdsSpy.mockClear();
});

const mockDua: QuranicDua = {
  id: "2:201",
  surahNumber: 2,
  ayahNumber: 201,
  arabic: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً",
  transliteration: "Rabbana atina fid-dunya hasanatan",
  translationBosnian: "Gospodaru naš, daj nam u ovom svijetu dobro.",
  category: "rabbana",
};

describe("DuaCard", () => {
  beforeEach(() => {
    playAyahIdsSpy.mockClear();
  });

  it("renders a play button to listen to the dua", () => {
    render(<DuaCard dua={mockDua} />);
    const playBtns = screen.getAllByRole("button", { name: /slušaj dovu, kur'an/i });
    expect(playBtns.length).toBeGreaterThanOrEqual(1);
  });

  it("clicking play button calls playAyahIds with single ayah id for single-verse dua", async () => {
    const user = userEvent.setup();
    render(<DuaCard dua={mockDua} />);
    const playBtns = screen.getAllByRole("button", { name: /slušaj dovu, kur'an/i });
    await user.click(playBtns[0]);
    expect(playAyahIdsSpy).toHaveBeenCalledTimes(1);
    expect(playAyahIdsSpy).toHaveBeenCalledWith(["2:201"]);
  });

  it("clicking play on merged dua calls playAyahIds with all ayah ids in range", async () => {
    const user = userEvent.setup();
    const mergedDua = {
      ...mockDua,
      id: "3:191-194",
      surahNumber: 3,
      ayahNumber: 191,
      ayahEnd: 194,
      arabic: "Arabic combined",
      transliteration: "Trans combined",
      translationBosnian: "Bosnian combined",
      category: "rabbana" as const,
    };
    render(<DuaCard dua={mergedDua} />);
    const playBtns = screen.getAllByRole("button", { name: /slušaj dovu, kur'an/i });
    await user.click(playBtns[0]);
    expect(playAyahIdsSpy).toHaveBeenCalledTimes(1);
    expect(playAyahIdsSpy).toHaveBeenCalledWith(["3:191", "3:192", "3:193", "3:194"]);
  });

  it("renders Arabic text", () => {
    render(<DuaCard dua={mockDua} />);
    const els = screen.getAllByText(mockDua.arabic);
    expect(els.length).toBeGreaterThanOrEqual(1);
  });

  it("renders transliteration", () => {
    render(<DuaCard dua={mockDua} />);
    const els = screen.getAllByText(/Rabbana atina/);
    expect(els.length).toBeGreaterThanOrEqual(1);
  });

  it("renders Bosnian translation", () => {
    render(<DuaCard dua={mockDua} />);
    const els = screen.getAllByText(/Gospodaru naš, daj nam/);
    expect(els.length).toBeGreaterThanOrEqual(1);
  });

  it("shows citation as Kur'an surah:ayah", () => {
    render(<DuaCard dua={mockDua} />);
    const els = screen.getAllByText(/Kur'an\s+2:201/i);
    expect(els.length).toBeGreaterThanOrEqual(1);
  });

  it("citation link goes to surah reader with ayah param", () => {
    render(<DuaCard dua={mockDua} />);
    const links = screen.getAllByRole("link", { name: /Kur'an\s+2:201/i });
    expect(links.length).toBeGreaterThanOrEqual(1);
    expect(links[0]).toHaveAttribute("href", "/surah/2?ayah=201");
  });

  it("says where the dua is from: the citation of its ayah", () => {
    render(<DuaCard dua={mockDua} />);
    const els = screen.getAllByText("Kur'an 2:201");
    expect(els.length).toBeGreaterThanOrEqual(1);
  });

  it("renders as wide card (full width of container)", () => {
    render(<DuaCard dua={mockDua} />);
    const article = document.querySelector("article");
    expect(article).toBeInTheDocument();
    expect(article?.className).toMatch(/\bw-full\b/);
  });

  it("when dua has ayahEnd (merged range), shows citation as Kur'an 3:191–194 and links to first ayah", () => {
    const mergedDua = {
      ...mockDua,
      id: "3:191-194",
      surahNumber: 3,
      ayahNumber: 191,
      ayahEnd: 194,
      arabic: "Arabic combined",
      transliteration: "Trans combined",
      translationBosnian: "Bosnian combined",
      category: "rabbana" as const,
    };
    render(<DuaCard dua={mergedDua} />);
    const links = screen.getAllByRole("link", { name: /Kur'an\s+3:191[–-]194/i });
    expect(links.length).toBeGreaterThanOrEqual(1);
    expect(links[0]).toHaveAttribute("href", "/surah/3?ayah=191");
  });
});

// Phase 4, D10: a dua is the same ayah block as everywhere else, in a card.
describe("DuaCard as the shared ayah block", () => {
  it("is a card with the Arabic first and right aligned, then the transcription, then the translation", () => {
    render(<DuaCard dua={mockDua} />);
    const card = screen.getByRole("article");
    expect(card).toHaveClass("rounded-card", "border", "border-line", "bg-surface");
    const arabic = screen.getByText(mockDua.arabic);
    expect(arabic).toHaveAttribute("lang", "ar");
    expect(arabic).toHaveAttribute("dir", "rtl");
    expect(arabic).toHaveClass("text-right");
    const transliteration = card.querySelector('[data-ayah-part="transliteration"]')!;
    const translation = card.querySelector('[data-ayah-part="translation"]')!;
    expect(transliteration).toHaveTextContent(mockDua.transliteration);
    expect(translation).toHaveTextContent(mockDua.translationBosnian);
    expect(translation).toHaveClass("text-left");
    expect(arabic.compareDocumentPosition(transliteration) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(transliteration.compareDocumentPosition(translation) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("has no label above the text and does not shout", () => {
    const { container } = render(<DuaCard dua={mockDua} />);
    expect(screen.queryByText("Dova iz Kur'ana")).not.toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(/uppercase|rounded-2xl/);
  });

  it("keeps the play button's name and gives it a 44 px target", () => {
    render(<DuaCard dua={mockDua} />);
    const play = screen.getByRole("button", { name: "Slušaj dovu, Kur'an 2:201" });
    expect(play).toHaveClass("h-11", "w-11");
  });

  it("keeps the citation as a link to the ayah in the reader", () => {
    render(<DuaCard dua={mockDua} />);
    expect(screen.getByRole("link", { name: "Kur'an 2:201" })).toHaveAttribute("href", "/surah/2?ayah=201");
  });
});
