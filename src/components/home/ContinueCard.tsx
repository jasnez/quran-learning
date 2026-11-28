"use client";

import { formatTimeAgo } from "@/lib/format";
import { useStoredPosition } from "@/lib/progress/useStoredPosition";
import { useMounted } from "@/lib/useMounted";
import { ButtonLink } from "@/components/ui";

/**
 * "Nastavi" (Phase 4, D6): where the visitor stopped, with one primary button that continues in
 * the mode last used; the other mode is a quiet link. The card has its height in the static HTML
 * and gets its words after hydration, so nothing under it moves. Whether the card is shown at all
 * is decided before paint, by the root's data-has-progress (see useStoredPosition).
 */
export function ContinueCard() {
  const mounted = useMounted();
  const position = useStoredPosition();
  const learning = position?.mode === "learning";
  const timeLabel = mounted && position?.timestamp ? formatTimeAgo(position.timestamp) : "";

  return (
    <section
      aria-labelledby="continue-heading"
      className="min-h-[10.5rem] rounded-card border border-line bg-surface p-4"
    >
      <h2 id="continue-heading" className="text-xl font-bold leading-tight text-ink">
        Nastavi
      </h2>
      {mounted && position && (
        <>
          <p className="mt-1 text-[1.0625rem] text-ink">
            {position.surahName}, {position.ayahNumber}. ajet
          </p>
          <p className="text-sm text-ink-muted">
            {learning ? "Učenje" : "Čitanje"}
            {timeLabel ? `, ${timeLabel}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ButtonLink href={learning ? position.learnHref : position.readerHref} variant="primary">
              {learning ? "Nastavi učenje" : "Nastavi čitanje"}
            </ButtonLink>
            <ButtonLink href={learning ? position.readerHref : position.learnHref} variant="quiet">
              {learning ? "Otvori u čitaču" : "Uči ajet po ajet"}
            </ButtonLink>
          </div>
        </>
      )}
    </section>
  );
}
