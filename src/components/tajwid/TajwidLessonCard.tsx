"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useProgressStore } from "@/store/progressStore";
import type { TajwidLesson } from "@/data/tajwid-lessons";

/**
 * A lesson as a row of the numbered list on /tajwid (Phase 4, D10): its number, title, subtitle
 * and where the reader is with it, in words. Renders its own list item; put it in an `ol`.
 */
export function TajwidLessonCard({ lesson, index }: { lesson: TajwidLesson; index: number }) {
  const status = useProgressStore((s) => s.tajwidLessonProgress[lesson.slug]);
  const completed = status?.status === "completed";
  const stateWords = completed ? "Završeno" : status?.status === "in_progress" ? "U toku" : "Nije započeto";

  return (
    <li>
      <Link
        href={`/tajwid/${lesson.slug}`}
        className="flex min-h-14 items-start gap-3 border-t border-line py-3 transition-colors duration-press ease-standard hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
      >
        <span className="w-7 shrink-0 pt-0.5 text-[0.8125rem] tabular-nums text-ink-muted" aria-hidden="true">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <h2 className="font-semibold text-ink">{lesson.title}</h2>
          <span className="block text-sm text-ink-muted">{lesson.subtitle}</span>
          <span
            data-lesson-state
            className={`mt-1 flex items-center gap-1 text-sm ${completed ? "font-semibold text-success-text" : "text-ink-muted"}`}
          >
            {completed && <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />}
            <span>{stateWords}</span>
            {status?.quizScore != null && status.quizTotal != null && (
              <span className="font-normal tabular-nums text-ink-muted">
                ({status.quizScore}/{status.quizTotal})
              </span>
            )}
          </span>
        </span>
      </Link>
    </li>
  );
}
