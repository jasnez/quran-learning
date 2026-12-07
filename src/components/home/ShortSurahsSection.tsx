"use client";

import { useMemo } from "react";
import Link from "next/link";
import type { SurahSummary } from "@/types/quran";
import { AYAH_FORMS, formatCount, formatNumber } from "@/lib/format";
import { ayahsDoneCount } from "@/lib/progress/ayahsDone";
import { useMounted } from "@/lib/useMounted";
import { useProgressStore } from "@/store/progressStore";

/** The short surahs a beginner starts with. */
const SHORT_SURAHS = [1, 112, 113, 114];
const ROWS = SHORT_SURAHS.length;
const MAX_STARTED = 2;

type Row = { surah: SurahSummary; done: number };

/**
 * "Kratke sure" on the home page (Phase 4, D6): four list rows. Surahs that were started and not
 * finished come first (the latest opened on top, two at most), then the short ones. Always four
 * rows of one height: the static HTML lists the short surahs, and nothing moves when the stored
 * progress arrives.
 */
export function ShortSurahsSection({ allSurahs }: { allSurahs: SurahSummary[] }) {
  const mounted = useMounted();
  const progressMap = useProgressStore((s) => s.surahProgressMap);

  const rows = useMemo<Row[]>(() => {
    const byNumber = new Map(allSurahs.map((s) => [s.surahNumber, s]));
    const result: Row[] = [];
    const seen = new Set<number>();
    const add = (surah: SurahSummary | undefined, done: number) => {
      if (!surah || seen.has(surah.surahNumber) || result.length >= ROWS) return;
      seen.add(surah.surahNumber);
      result.push({ surah, done });
    };

    if (mounted) {
      Object.values(progressMap)
        .map((p) => ({ surah: byNumber.get(p.surahNumber), done: ayahsDoneCount(p), at: Date.parse(p.lastAccessedAt) || 0 }))
        .filter((p) => p.surah && p.done > 0 && p.done < p.surah.ayahCount)
        .sort((a, b) => b.at - a.at)
        .slice(0, MAX_STARTED)
        .forEach((p) => add(p.surah, p.done));
    }
    for (const n of SHORT_SURAHS) add(byNumber.get(n), mounted ? ayahsDoneCount(progressMap[n]) : 0);
    return result;
  }, [mounted, progressMap, allSurahs]);

  return (
    <section aria-labelledby="short-surahs-heading">
      <h2 id="short-surahs-heading" className="text-xl font-bold leading-tight text-ink">
        Kratke sure
      </h2>
      <ul className="mt-3 border-b border-line">
        {rows.map(({ surah, done }) => {
          const started = done > 0 && done < surah.ayahCount;
          return (
            <li key={surah.surahNumber}>
              <Link
                href={`/surah/${surah.surahNumber}`}
                className="flex min-h-14 items-center gap-3 border-t border-line py-2 transition-colors duration-press ease-standard hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{surah.nameLatin}</span>{" "}
                  <span className="block truncate text-sm text-ink-muted">
                    {started
                      ? `Pročitano: ${formatNumber(done)} od ${formatNumber(surah.ayahCount)} ajeta`
                      : formatCount(surah.ayahCount, AYAH_FORMS)}
                  </span>
                </span>{" "}
                <span className="font-arabic text-xl text-ink" lang="ar" dir="rtl">
                  {surah.nameArabic}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
