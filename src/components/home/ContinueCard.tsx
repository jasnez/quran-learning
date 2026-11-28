"use client";

import { useEffect } from "react";
import surahsData from "@/data/surahs.json";
import { formatTimeAgo } from "@/lib/format";
import { useMounted } from "@/lib/useMounted";
import { useProgressStore } from "@/store/progressStore";
import { ButtonLink } from "@/components/ui";

/**
 * "Nastavi" (Phase 4, D6): where the visitor stopped, with one primary button that continues in
 * the mode last used; the other mode is a quiet link. The card has its height in the static HTML
 * and gets its words after hydration, so nothing under it moves.
 *
 * It also keeps the root's data-has-progress (set before paint by themeInitScript) in step with
 * the store: the attribute is what shows this card and hides the intro of a first visit.
 */
export function ContinueCard() {
  const mounted = useMounted();
  const surahNumber = useProgressStore((s) => s.lastSurahNumber);
  const ayahNumber = useProgressStore((s) => s.lastAyahNumber);
  const mode = useProgressStore((s) => s.lastMode);
  const storedName = useProgressStore((s) => s.lastSurahNameLatin ?? "");
  const timestamp = useProgressStore((s) => s.timestamp ?? "");
  const hasPosition = surahNumber >= 1;

  useEffect(() => {
    document.documentElement.toggleAttribute("data-has-progress", hasPosition);
  }, [hasPosition]);

  // The stored name is the one current when the position was saved; show today's name.
  const name = surahsData.find((s) => s.surahNumber === surahNumber)?.nameLatin ?? storedName;
  const readerHref = `/surah/${surahNumber}?ayah=${ayahNumber}`;
  const learnHref = `/learn/${surahNumber}?ayah=${ayahNumber}`;
  const learning = mode === "learning";
  const timeLabel = mounted && timestamp ? formatTimeAgo(timestamp) : "";

  return (
    <section
      aria-labelledby="continue-heading"
      className="min-h-[10.5rem] rounded-card border border-line bg-surface p-4"
    >
      <h2 id="continue-heading" className="text-xl font-bold leading-tight text-ink">
        Nastavi
      </h2>
      {mounted && hasPosition && (
        <>
          <p className="mt-1 text-[1.0625rem] text-ink">
            {name}, {ayahNumber}. ajet
          </p>
          <p className="text-sm text-ink-muted">
            {learning ? "Učenje" : "Čitanje"}
            {timeLabel ? `, ${timeLabel}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ButtonLink href={learning ? learnHref : readerHref} variant="primary">
              {learning ? "Nastavi učenje" : "Nastavi čitanje"}
            </ButtonLink>
            <ButtonLink href={learning ? readerHref : learnHref} variant="quiet">
              {learning ? "Otvori u čitaču" : "Uči ajet po ajet"}
            </ButtonLink>
          </div>
        </>
      )}
    </section>
  );
}
