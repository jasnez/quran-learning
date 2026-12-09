"use client";

import Link from "next/link";
import { usePlayerStore } from "@/store/playerStore";
import { getAyahIdsFromDua } from "@/lib/duas/getAyahIdsFromDua";
import type { DisplayDua } from "@/types/duas";
import { AyahText } from "@/components/quran/AyahText";
import { PlayIcon } from "@/components/ui/icons";

type DuaCardProps = { dua: DisplayDua };

/**
 * A Quranic dua as a card (Phase 4, D10): the same ayah block as everywhere else (Arabic,
 * transcription, translation), then where it is from and a button to hear it.
 */
export function DuaCard({ dua }: DuaCardProps) {
  const citationLabel =
    dua.ayahEnd != null
      ? `Kur'an ${dua.surahNumber}:${dua.ayahNumber}–${dua.ayahEnd}`
      : `Kur'an ${dua.surahNumber}:${dua.ayahNumber}`;
  const readerHref = `/surah/${dua.surahNumber}?ayah=${dua.ayahNumber}`;

  const handlePlay = () => {
    const ids = getAyahIdsFromDua(dua);
    usePlayerStore.getState().playAyahIds(ids);
  };

  return (
    <article
      className="w-full rounded-card border border-line bg-surface p-4 md:p-5"
      aria-labelledby={`dua-arabic-${dua.id}`}
    >
      <AyahText
        arabic={
          <p
            id={`dua-arabic-${dua.id}`}
            className="text-right font-arabic text-[1.625rem] leading-[2] text-ink md:text-[1.75rem]"
            dir="rtl"
            lang="ar"
          >
            {dua.arabic}
          </p>
        }
        transliteration={dua.transliteration}
        translation={dua.translationBosnian}
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <Link
          href={readerHref}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-text underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
        >
          {citationLabel}
        </Link>
        <button
          type="button"
          onClick={handlePlay}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors duration-press ease-standard hover:bg-surface-sunken hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
          aria-label={`Slušaj dovu, ${citationLabel}`}
        >
          <PlayIcon className="h-5 w-5" />
        </button>
      </div>
    </article>
  );
}
