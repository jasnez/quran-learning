/**
 * @vitest-environment jsdom
 *
 * One of the 99 names as a list row: the whole row is the button that plays it.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NameRow } from "../NameRow";

const name = {
  index: 1,
  arabic: "ٱلرَّحْمَـانُ",
  transliteration: "Er-Raḥmān",
  translationBosnian: "Premilostivi",
};

afterEach(cleanup);

function renderRow(playing = false, onPlay = vi.fn()) {
  render(
    <ul>
      <NameRow name={name} playing={playing} onPlay={onPlay} />
    </ul>,
  );
  return { onPlay, row: screen.getByRole("button") };
}

describe("NameRow", () => {
  it("is a list item whose whole row is one button, at least 56 px tall", () => {
    const { row } = renderRow();
    expect(row.closest("li")).not.toBeNull();
    expect(row).toHaveClass("min-h-14", "w-full");
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  // WCAG 2.5.3 (label in name): the name is the row's own text, so what is seen can be said
  // to voice control; an aria-label that left the Arabic out failed axe.
  it("is named by its own content: transcription, meaning, the Arabic, and what a tap does", () => {
    const { row } = renderRow();
    expect(row).not.toHaveAttribute("aria-label");
    expect(row).toHaveAccessibleName(`Er-Raḥmān Premilostivi ${name.arabic}, pusti`);
    expect(within(row).getByText(", pusti")).toHaveClass("sr-only");
  });

  it("shows the number, the transcription, the meaning and the Arabic, marked as Arabic", () => {
    const { row } = renderRow();
    expect(within(row).getByText("1")).toHaveAttribute("aria-hidden", "true");
    expect(within(row).getByText("Er-Raḥmān")).toBeInTheDocument();
    expect(within(row).getByText("Premilostivi")).toBeInTheDocument();
    const arabic = within(row).getByText(name.arabic);
    expect(arabic).toHaveAttribute("lang", "ar");
    expect(arabic).toHaveAttribute("dir", "rtl");
  });

  it("calls onPlay with the name's number on a tap", async () => {
    const { onPlay, row } = renderRow();
    await userEvent.click(row);
    expect(onPlay).toHaveBeenCalledWith(1);
  });

  it("while its sound plays: highlighted, pressed, and marked for the list to scroll to", () => {
    const { row } = renderRow(true);
    expect(row).toHaveAttribute("aria-pressed", "true");
    expect(row).toHaveClass("bg-highlight");
    expect(row).toHaveAttribute("data-playing", "true");
  });

  it("otherwise: not pressed, no highlight", () => {
    const { row } = renderRow(false);
    expect(row).toHaveAttribute("aria-pressed", "false");
    expect(row).not.toHaveClass("bg-highlight");
    expect(row).not.toHaveAttribute("data-playing");
  });

  it("has no audio element of its own and does not shout", () => {
    const { row } = renderRow();
    expect(document.querySelector("audio")).toBeNull();
    expect(row.outerHTML).not.toContain("uppercase");
  });
});
