/**
 * @vitest-environment jsdom
 *
 * The 99 names as a list (Phase 4, D10): a tap plays a name, "Pusti redom" plays them in order
 * and the list follows the name that sounds.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ALLAH_NAMES } from "@/lib/names/data";
import { NamesPageContent } from "../NamesPageContent";

/** The page's one audio element; tests end a recording or fail it. */
class FakeAudio {
  static last: FakeAudio | null = null;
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
    return Promise.resolve();
  }
  pause() {}
  emit(type: string) {
    for (const fn of this.handlers.get(type) ?? []) fn();
  }
}

const scrollIntoView = vi.fn();
const list = () => screen.getByRole("list", { name: "Allahova lijepa imena" });
const rows = () => within(list()).getAllByRole("button");
const pressed = () => rows().filter((b) => b.getAttribute("aria-pressed") === "true");

beforeEach(() => {
  FakeAudio.last = null;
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
    expect(rows()).toHaveLength(99);
    expect(within(list()).getAllByRole("listitem")).toHaveLength(99);
    const first = ALLAH_NAMES[0];
    expect(rows()[0]).toHaveAccessibleName(`${first.transliteration}, ${first.translationBosnian}, pusti`);
    const last = ALLAH_NAMES[98];
    expect(rows()[98]).toHaveAccessibleName(`${last.transliteration}, ${last.translationBosnian}, pusti`);
    expect(document.querySelectorAll("audio")).toHaveLength(0);
  });

  it("a tap on a row plays that name and marks only that row", async () => {
    const user = userEvent.setup();
    render(<NamesPageContent />);
    await user.click(rows()[4]);
    expect(FakeAudio.last!.src).toMatch(/\/5\.mp3$/);
    expect(pressed()).toEqual([rows()[4]]);
    // One name on its own: the page does not move.
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("Pusti redom starts at the first name and turns into Zaustavi", async () => {
    const user = userEvent.setup();
    render(<NamesPageContent />);
    await user.click(screen.getByRole("button", { name: "Pusti redom" }));
    expect(pressed()).toEqual([rows()[0]]);
    expect(screen.queryByRole("button", { name: "Pusti redom" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Zaustavi" }));
    expect(pressed()).toEqual([]);
    expect(screen.getByRole("button", { name: "Pusti redom" })).toBeInTheDocument();
  });

  it("in a sequence the next name follows the one that ended, and the list scrolls to it", async () => {
    const user = userEvent.setup();
    render(<NamesPageContent />);
    await user.click(screen.getByRole("button", { name: "Pusti redom" }));
    act(() => FakeAudio.last!.emit("ended"));
    expect(pressed()).toEqual([rows()[1]]);
    expect(scrollIntoView).toHaveBeenLastCalledWith(expect.objectContaining({ block: "nearest" }));
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(rows()[1]);
  });

  it("has a status line from the start, empty, and puts the error into it when a recording fails", async () => {
    const user = userEvent.setup();
    render(<NamesPageContent />);
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    expect(status).toHaveClass("sr-only");

    await user.click(screen.getByRole("button", { name: "Pusti redom" }));
    act(() => FakeAudio.last!.emit("error"));
    expect(status).toHaveTextContent("Snimak se nije učitao. Provjeri internet i pokušaj ponovo.");
    expect(status).not.toHaveClass("sr-only");
    expect(pressed()).toEqual([]);
    expect(screen.getByRole("button", { name: "Pusti redom" })).toBeInTheDocument();
  });

  it("does not shout: no uppercase", () => {
    const { container } = render(<NamesPageContent />);
    expect(container.innerHTML).not.toContain("uppercase");
  });
});
