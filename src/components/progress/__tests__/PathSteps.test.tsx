/**
 * @vitest-environment jsdom
 *
 * "Tvoj put": four steps, each a link with its number in words. A finished step is filled gold
 * with a check; the text stays, because the color alone says nothing to many readers.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { pathSteps } from "@/lib/progress/path";
import { PathSteps } from "../PathSteps";

afterEach(cleanup);

const steps = (lessonsCompleted: number) => pathSteps({ map: {}, lessonsCompleted, lessonsTotal: 5 });

describe("PathSteps", () => {
  it("is an ordered list of four links, in the order of the path", () => {
    render(<PathSteps steps={steps(2)} />);
    const list = screen.getByRole("list");
    expect(list.tagName).toBe("OL");
    const links = within(list).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/harfovi", "/tajwid", "/progress", "/surahs?view=juz"]);
    expect(within(list).getAllByRole("listitem")).toHaveLength(4);
  });

  it("names each link with the step and its number in words", () => {
    render(<PathSteps steps={steps(2)} />);
    expect(screen.getByRole("link", { name: "Harfovi 28 harfova" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tedžvid 2 od 5 lekcija" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sure 0 završenih" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hatma 0 od 30 džuzeva" })).toBeInTheDocument();
  });

  it("shows the number of a step that is not finished in a gold ring", () => {
    render(<PathSteps steps={steps(2)} />);
    const dot = screen.getByRole("link", { name: /Tedžvid/ }).querySelector("[data-step-dot]")!;
    expect(dot).toHaveTextContent("2");
    expect(dot).toHaveClass("border-gold");
    expect(dot).not.toHaveClass("bg-gold");
    expect(dot).toHaveAttribute("aria-hidden", "true");
    expect(dot.querySelector("svg")).toBeNull();
  });

  it("fills a finished step with gold and a check, and keeps its text", () => {
    render(<PathSteps steps={steps(5)} />);
    const link = screen.getByRole("link", { name: "Tedžvid 5 od 5 lekcija" });
    const dot = link.querySelector("[data-step-dot]")!;
    expect(dot).toHaveClass("bg-gold", "text-paper");
    expect(dot.querySelector("svg")).not.toBeNull();
    expect(dot).not.toHaveTextContent("2");
    expect(within(link).getByText("5 od 5 lekcija")).toBeVisible();
  });

  // After hydration "5 lekcija" becomes "2 od 5 lekcija". The words are centered, so a text that
  // changed in place would move sideways (a layout shift, measured in home.spec.ts). The box that
  // holds them is as wide as the step and stays; the words inside are replaced, not moved.
  it("keeps the box of a step's words in place when the words change", () => {
    const { rerender } = render(<PathSteps steps={steps(0)} />);
    const link = screen.getByRole("link", { name: /Tedžvid/ });
    const box = link.querySelector("[data-step-text]")!;
    expect(box).toHaveClass("block", "w-full", "min-h-[2.5em]");
    const before = within(link).getByText("0 od 5 lekcija");

    rerender(<PathSteps steps={steps(2)} />);
    const after = within(link).getByText("2 od 5 lekcija");
    expect(link.querySelector("[data-step-text]")).toBe(box);
    expect(after).not.toBe(before);
    expect(before.isConnected).toBe(false);
  });

  it("does not shout: no uppercase", () => {
    const { container } = render(<PathSteps steps={steps(5)} />);
    expect(container.innerHTML).not.toContain("uppercase");
  });
});
