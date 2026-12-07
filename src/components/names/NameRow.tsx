"use client";

import type { AllahName } from "@/types/names";

type NameRowProps = {
  name: AllahName;
  /** Its recording sounds right now. */
  playing: boolean;
  onPlay: (index: number) => void;
};

/**
 * One of the 99 names as a list row (Phase 4, D10). The whole row is the button that plays the
 * name; while it sounds the row has the reader's highlight and is a pressed toggle.
 */
export function NameRow({ name, playing, onPlay }: NameRowProps) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={playing}
        data-playing={playing ? "true" : undefined}
        onClick={() => onPlay(name.index)}
        className={`flex min-h-14 w-full items-center gap-3 border-t border-line px-1 py-1 text-left transition-colors duration-press ease-standard focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-text ${
          playing ? "bg-highlight" : "hover:bg-surface-sunken"
        }`}
      >
        <span className="w-7 shrink-0 text-[0.8125rem] tabular-nums text-ink-muted" aria-hidden="true">
          {name.index}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{name.transliteration}</span>{" "}
          <span className="block text-sm text-ink-muted">{name.translationBosnian}</span>
        </span>{" "}
        <span className="shrink-0 font-arabic text-[1.625rem] leading-none text-ink" lang="ar" dir="rtl">
          {name.arabic}
        </span>
        {/* The button is named by its own text (WCAG 2.5.3); this adds what a tap does. */}
        <span className="sr-only">, pusti</span>
      </button>
    </li>
  );
}
