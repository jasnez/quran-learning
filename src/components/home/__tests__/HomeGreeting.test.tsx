/**
 * @vitest-environment jsdom
 *
 * The greeting of a return visit. The static HTML is built on another day than the visit, so the
 * date is written on the client only, into a line that already has its height.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { HomeGreeting } from "../HomeGreeting";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 10, 25, 9, 30), toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("HomeGreeting", () => {
  it("greets with the page's h1", () => {
    render(<HomeGreeting />);
    expect(screen.getByRole("heading", { level: 1, name: "Selam!" })).toBeInTheDocument();
  });

  it("shows today's date after mount", () => {
    render(<HomeGreeting />);
    expect(screen.getByText("srijeda, 25. novembar")).toBeInTheDocument();
  });

  it("has no date in the static HTML, but the line for it is there", () => {
    const html = renderToString(<HomeGreeting />);
    expect(html).toContain("Selam!");
    expect(html).not.toContain("novembar");
    expect(html).toContain("data-home-date");
    expect(html).toMatch(/min-h-\[/);
  });
});
