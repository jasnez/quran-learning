"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import type { SurahSummary } from "@/types/quran";
import { useProgressStore } from "@/store/progressStore";
import { formatNumber } from "@/lib/format";
import { formatListeningTime } from "@/lib/formatListeningTime";
import { ayahsDoneCount } from "@/lib/progress/ayahsDone";
import { useMounted } from "@/lib/useMounted";
import { ChoiceGroup } from "@/components/ui";
import { HatmaGrid } from "./HatmaGrid";
import { MyPath } from "./MyPath";

type FilterKind = "sve" | "zapocete" | "zavrsene" | "nepocete";
type SortKind = "surah" | "progress" | "lastAccessed";

const FILTERS: readonly { value: FilterKind; label: string }[] = [
  { value: "sve", label: "Sve" },
  { value: "zapocete", label: "Započete" },
  { value: "zavrsene", label: "Završene" },
  { value: "nepocete", label: "Nezapočete" },
];

/** What stands in place of the list when a filter finds no surah. "Sve" always finds them. */
const EMPTY_FILTER: Partial<Record<FilterKind, string>> = {
  zapocete: "Nema sura koje su započete, a nisu završene.",
  zavrsene: "Još nema završenih sura.",
  nepocete: "Sve sure su započete.",
};

const H2 = "text-xl font-bold leading-tight text-ink";

type ProgressContentProps = {
  surahs: SurahSummary[];
  /** Slugs of today's tajwid lessons, for "Tvoj put". */
  lessonSlugs: readonly string[];
};

/**
 * /progress (Phase 4, D9): "Tvoj put", one line of totals, the surahs as list rows, and the
 * hatma. An ayah counts when it was read or heard; the numbers are computed from the stored
 * progress when shown, and nothing new is stored.
 *
 * Everything under "Tvoj put" follows the stored progress (the totals line is there or not, the
 * default filter decides whether the list has 114 rows or two), and the build cannot know it. So
 * that part is not in the static HTML: a box keeps its room, tall enough to hold the footer under
 * the screen's edge, and the real content replaces it after hydration. With all 114 rows in the
 * static HTML a return visit saw them collapse and the hatma jump up (layout shift 0.59).
 */
export function ProgressContent({ surahs, lessonSlugs }: ProgressContentProps) {
  // Null until the reader picks a filter: then the default follows the progress.
  const [chosenFilter, setChosenFilter] = useState<FilterKind | null>(null);
  const [sort, setSort] = useState<SortKind>("surah");
  const sortId = useId();
  const mounted = useMounted();

  const progressMap = useProgressStore((s) => s.surahProgressMap);
  const totalTimeMs = useProgressStore((s) => s.totalListeningTimeMs);

  const all = useMemo(
    () =>
      surahs.map((surah) => {
        const p = progressMap[surah.surahNumber];
        // Never more than the surah has, whatever is stored.
        const done = Math.min(ayahsDoneCount(p), surah.ayahCount);
        return { surah, done, total: surah.ayahCount, lastAccessed: p?.lastAccessedAt ?? "" };
      }),
    [surahs, progressMap],
  );

  const startedCount = all.filter((x) => x.done > 0).length;
  const ayahCount = all.reduce((sum, x) => sum + x.done, 0);
  const hasUnfinished = all.some((x) => x.done > 0 && x.done < x.total);
  // Someone in the middle of surahs sees those first; everyone else sees all.
  const filter: FilterKind = chosenFilter ?? (hasUnfinished ? "zapocete" : "sve");

  const rows = useMemo(() => {
    let list = all;
    if (filter === "zapocete") list = list.filter((x) => x.done > 0 && x.done < x.total);
    else if (filter === "zavrsene") list = list.filter((x) => x.total > 0 && x.done >= x.total);
    else if (filter === "nepocete") list = list.filter((x) => x.done === 0);

    if (sort === "progress") return [...list].sort((a, b) => b.done / b.total - a.done / a.total);
    if (sort === "lastAccessed") {
      return [...list].sort((a, b) => (Date.parse(b.lastAccessed) || 0) - (Date.parse(a.lastAccessed) || 0));
    }
    return [...list].sort((a, b) => a.surah.surahNumber - b.surah.surahNumber);
  }, [all, filter, sort]);

  const emptyText = rows.length === 0 ? EMPTY_FILTER[filter] : undefined;

  const hasAnyProgress = startedCount > 0 || totalTimeMs > 0;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-read text-[1.875rem] font-bold leading-[1.15] text-ink">Napredak</h1>

      <section aria-labelledby="progress-path-heading">
        <h2 id="progress-path-heading" className={H2}>
          Tvoj put
        </h2>
        <div className="mt-3">
          <MyPath lessonSlugs={lessonSlugs} />
        </div>
      </section>

      {!mounted && <div data-progress-pending aria-hidden="true" className="min-h-[calc(100dvh-16rem)]" />}

      {mounted && hasAnyProgress && (
        <p data-progress-totals className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] text-ink-muted">
          <span>Započete sure: {formatNumber(startedCount)}</span>{" "}
          <span aria-hidden="true">·</span>{" "}
          <span>Ajeti: {formatNumber(ayahCount)}</span>{" "}
          <span aria-hidden="true">·</span>{" "}
          <span>Slušanje: {formatListeningTime(totalTimeMs)}</span>
        </p>
      )}

      {mounted && (
        <section aria-labelledby="progress-surahs-heading">
          <h2 id="progress-surahs-heading" className={H2}>
            Sure
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
            {/* One of four, so radios: a toggle that cannot be switched off says the wrong thing. */}
            <ChoiceGroup
              legend="Filter sura"
              hideLegend
              name="progress-filter"
              options={FILTERS}
              value={filter}
              onChange={setChosenFilter}
            />
            <div className="flex items-center gap-2">
              <label htmlFor={sortId} className="text-sm text-ink-muted">
                Redoslijed
              </label>
              <select
                id={sortId}
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKind)}
                className="h-9 rounded-control border border-line-strong bg-surface px-3 text-sm text-ink"
              >
                <option value="surah">Po redu u Kur&apos;anu</option>
                <option value="progress">Po napretku</option>
                <option value="lastAccessed">Nedavno otvorene</option>
              </select>
            </div>
          </div>

          {emptyText ? (
            <p data-progress-empty className="mt-3 border-y border-line py-4 text-[0.9375rem] text-ink-muted">
              {emptyText}
            </p>
          ) : (
            <ul aria-labelledby="progress-surahs-heading" className="mt-3 border-b border-line">
              {rows.map(({ surah, done, total }) => (
                <li key={surah.id}>
                  <Link
                    href={`/surah/${surah.surahNumber}`}
                    className="flex min-h-14 items-center gap-3 border-t border-line py-2 transition-colors duration-press ease-standard hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
                  >
                    <span className="w-7 shrink-0 text-[0.8125rem] tabular-nums text-ink-muted" aria-hidden="true">
                      {surah.surahNumber}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{surah.nameLatin}</span>{" "}
                      <span className="block text-sm tabular-nums text-ink-muted">
                        {formatNumber(done)} od {formatNumber(total)} ajeta
                      </span>
                    </span>{" "}
                    {total > 0 && done >= total && (
                      <span data-surah-done className="flex shrink-0 items-center gap-1 text-sm font-semibold text-success-text">
                        <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                        <span>Završeno</span>
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {mounted && (
        <section aria-labelledby="progress-hatma-heading">
          <h2 id="progress-hatma-heading" className={H2}>
            Hatma
          </h2>
          <div className="mt-3">
            <HatmaGrid map={progressMap} />
          </div>
        </section>
      )}
    </div>
  );
}
