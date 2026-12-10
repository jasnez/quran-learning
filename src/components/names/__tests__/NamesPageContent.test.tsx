/**
 * @vitest-environment jsdom
 *
 * The 99 names as a list (Phase 4, D10): a tap plays a name, "Pusti redom" plays them in order
 * and the list follows the name that sounds.
 *
 * The rows are found with plain DOM queries: a query by role computes the name of all 99
 * buttons each time, which made these tests take up to ten seconds each.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ALLAH_NAMES } from "@/lib/names/data";
import { NamesPageContent } from "../NamesPageContent";

/** The page's one audio element; tests end a recording or fail it. */
class FakeAudio {
  static last: FakeAudio | null = null;
  static rejectPlayWith: DOMException | null = null;
  src = "";
  preload = "";
  private handlers = new Map<string, Set<() => void>>();
  constructor() {
    FakeAudio.last = this;
  }
  addEventListener(type: string, fn: () => void) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type)!.add(fn);
  }
  removeEventListener(type: string, fn: () => void) {
    this.handlers.get(type)?.delete(fn);
  }
  play() {
    return FakeAudio.rejectPlayWith ? Promise.reject(FakeAudio.rejectPlayWith) : Promise.resolve();
  }
  pause() {}
  emit(type: string) {
    for (const fn of this.handlers.get(type) ?? []) fn();
  }
}

const scrollIntoView = vi.fn();
const list = () => document.querySelector<HTMLElement>('ul[aria-label="Allahova lijepa imena"]')!;
const rows = () => [...list().querySelectorAll<HTMLButtonElement>(":scope > li > button")];
const pressed = () => [...list().querySelectorAll('button[aria-pressed="true"]')];
/** The button above the list, by its visible words. */
const control = (words: string) => screen.queryByText(words)?.closest("button") ?? null;

beforeEach(() => {
  FakeAudio.last = null;
  FakeAudio.rejectPlayWith = null;
  vi.stubGlobal("Audio", FakeAudio);
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("NamesPageContent", () => {
  it("lists the 99 names as rows, with the values from the data", () => {
    render(<NamesPageContent />);
    expect(list().tagName).toBe("UL");
    expect(rows()).toHaveLength(99);
    expect(list().querySelectorAll(":scope > li")).toHaveLength(99);
    const first = ALLAH_NAMES[0];
    expect(rows()[0]).toHaveAccessibleName(`${first.transliteration} ${first.translationBosnian} ${first.arabic}, pusti`);
    const last = ALLAH_NAMES[98];
    expect(rows()[98]).toHaveAccessibleName(`${last.transliteration} ${last.translationBosnian} ${last.arabic}, pusti`);
    expect(document.querySelectorAll("audio")).toHaveLength(0);
  });

  it("a tap on a row plays that name and marks only that row", () => {
    render(<NamesPageContent />);
    fireEvent.click(rows()[4]);
    expect(FakeAudio.last!.src).toMatch(/\/5\.mp3$/);
    expect(pressed()).toEqual([rows()[4]]);
    // One name on its own: the page does not move.
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("Pusti redom starts at the first name and turns into Zaustavi", () => {
    render(<NamesPageContent />);
    fireEvent.click(control("Pusti redom")!);
    expect(pressed()).toEqual([rows()[0]]);
    expect(control("Pusti redom")).toBeNull();
    fireEvent.click(control("Zaustavi")!);
    expect(pressed()).toEqual([]);
    expect(control("Pusti redom")).not.toBeNull();
    expect(control("Zaustavi")).toBeNull();
  });

  it("in a sequence the next name follows the one that ended, and the list scrolls to it", () => {
    render(<NamesPageContent />);
    fireEvent.click(control("Pusti redom")!);
    act(() => FakeAudio.last!.emit("ended"));
    expect(pressed()).toEqual([rows()[1]]);
    expect(scrollIntoView).toHaveBeenLastCalledWith(expect.objectContaining({ block: "nearest" }));
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(rows()[1]);
  });

  it("has a status line from the start, empty, and puts the error into it when a recording fails", () => {
    render(<NamesPageContent />);
    const status = document.querySelector<HTMLElement>('[role="status"]')!;
    expect(status).toBeEmptyDOMElement();
    expect(status).toHaveClass("sr-only");

    fireEvent.click(control("Pusti redom")!);
    act(() => FakeAudio.last!.emit("error"));
    expect(status).toHaveTextContent("Snimak se nije učitao. Provjeri internet i pokušaj ponovo.");
    expect(status).not.toHaveClass("sr-only");
    expect(pressed()).toEqual([]);
    expect(control("Pusti redom")).not.toBeNull();
  });

  it("when the browser refuses to play, says so and does not blame the internet", async () => {
    render(<NamesPageContent />);
    const status = document.querySelector<HTMLElement>('[role="status"]')!;
    FakeAudio.rejectPlayWith = new DOMException("not allowed", "NotAllowedError");
    await act(async () => fireEvent.click(rows()[4]));
    expect(status).toHaveTextContent("Preglednik nije pustio snimak. Dodirni ponovo.");
    expect(status).not.toHaveTextContent(/internet/i);
    expect(status).not.toHaveClass("sr-only");
    expect(pressed()).toEqual([]);
  });

  it("does not shout: no uppercase", () => {
    const { container } = render(<NamesPageContent />);
    expect(container.innerHTML).not.toContain("uppercase");
  });
});
