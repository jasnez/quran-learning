/**
 * @vitest-environment jsdom
 *
 * A tajwid lesson as a row of the numbered list (Phase 4, D10): number, title, subtitle and the
 * state in words. No rule chip, no card.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { TajwidLessonCard } from "../TajwidLessonCard";
import type { TajwidLesson } from "@/data/tajwid-lessons";
import type { TajwidLessonProgress } from "@/store/progressStore";

let progress: TajwidLessonProgress | undefined;

vi.mock("@/store/progressStore", () => ({
  useProgressStore: (sel: (s: { tajwidLessonProgress: Record<string, TajwidLessonProgress | undefined> }) => unknown) =>
    sel({ tajwidLessonProgress: { "lesson-2-mad": progress } }),
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const lesson = { slug: "lesson-2-mad", title: "Dužina vokala", subtitle: "Produživanje", ruleType: "mad" } as TajwidLesson;

function renderRow() {
  const { container } = render(
    <ol>
      <TajwidLessonCard lesson={lesson} index={1} />
    </ol>,
  );
  return { container, link: screen.getByRole("link") };
}

afterEach(() => {
  cleanup();
  progress = undefined;
});

describe("TajwidLessonCard", () => {
  it("is a list item whose row links to the lesson", () => {
    const { link } = renderRow();
    expect(link.closest("li")).not.toBeNull();
    expect(link).toHaveAttribute("href", "/tajwid/lesson-2-mad");
    expect(link).toHaveClass("border-t", "min-h-14");
  });

  it("shows the number, the title as a heading and the subtitle", () => {
    const { link } = renderRow();
    expect(within(link).getByText("2")).toHaveAttribute("aria-hidden", "true");
    expect(within(link).getByRole("heading", { level: 2, name: "Dužina vokala" })).toBeInTheDocument();
    expect(within(link).getByText("Produživanje")).toBeInTheDocument();
  });

  it("is not a card and has no rule chip", () => {
    const { container, link } = renderRow();
    expect(container.innerHTML).not.toMatch(/uppercase|shadow|rounded-2xl|rounded-full|ring-/);
    // The rule's name ("Medd") was a colored chip; the row says only what the lesson is.
    expect(within(link).queryByText("Medd")).not.toBeInTheDocument();
    expect(within(link).queryByText(/^Lekcija 2$/)).not.toBeInTheDocument();
  });

  it("says Nije započeto before the lesson was opened", () => {
    const { link } = renderRow();
    expect(within(link).getByText("Nije započeto")).toBeInTheDocument();
    expect(link.querySelector("svg")).toBeNull();
  });

  // QA P2-8: below the pass mark a lesson stays in progress; its best result is still shown.
  it("shows the best result of a lesson still in progress", () => {
    progress = { status: "in_progress", quizScore: 2, quizTotal: 5 };
    const { link } = renderRow();
    expect(within(link).getByText("U toku")).toBeInTheDocument();
    expect(within(link).getByText("(2/5)")).toBeInTheDocument();
    expect(link.querySelector("svg")).toBeNull();
  });

  it("shows the result of a completed lesson, in words and with a check", () => {
    progress = { status: "completed", quizScore: 4, quizTotal: 5, completedAt: "2026-11-10T10:00:00.000Z" };
    const { link } = renderRow();
    const state = within(link).getByText("Završeno").closest("[data-lesson-state]")!;
    expect(state).toHaveClass("text-success-text");
    expect(state.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(within(link).getByText("(4/5)")).toBeInTheDocument();
  });
});
