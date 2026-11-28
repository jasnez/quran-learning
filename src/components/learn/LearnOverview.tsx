"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { SurahSummary } from "@/types/quran";
import { AYAH_FORMS, formatCount } from "@/lib/format";
import { usePathSteps } from "@/lib/progress/usePathSteps";
import { useStoredPosition } from "@/lib/progress/useStoredPosition";
import { useMounted } from "@/lib/useMounted";
import { ButtonLink } from "@/components/ui";

const ROW =
  "flex min-h-14 items-center gap-3 py-2 transition-colors duration-press ease-standard hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";
const ROW_TITLE = "block truncate font-semibold text-ink";
const ROW_SUB = "block truncate text-sm text-ink-muted";

type LearnOverviewProps = {
  /** The short surahs offered for ayah-by-ayah learning, in order. */
  shortSurahs: SurahSummary[];
  lessonSlugs: readonly string[];
};

/**
 * /learn (Phase 4, D7): the page the "Učenje" tab always opens. First where to go on: the stored
 * position opened in ayah-by-ayah learning, or El-Fatiha for whoever has none (both are in the
 * static HTML; the root's data-has-progress shows one before paint). Then what there is to learn.
 */
export function LearnOverview({ shortSurahs, lessonSlugs }: LearnOverviewProps) {
  const mounted = useMounted();
  const position = useStoredPosition();
  const tajwid = usePathSteps(lessonSlugs).find((step) => step.id === "tajwid");

  const topics = [
    { href: "/harfovi", title: "Harfovi i izgovor", sub: "28 harfova" },
    { href: "/tajwid", title: "Tedžvid lekcije", sub: tajwid?.text ?? "" },
    { href: "/names", title: "Allahova lijepa imena", sub: "99 imena" },
  ];

  return (
    <div className="mx-auto flex max-w-[42rem] flex-col gap-5">
      <h1 className="font-read text-[1.875rem] font-bold leading-[1.15] text-ink">Učenje</h1>

      <section
        data-home="returning"
        aria-labelledby="learn-continue-heading"
        className="min-h-[8.5rem] rounded-card border border-line bg-surface p-4"
      >
        <h2 id="learn-continue-heading" className="text-xl font-bold leading-tight text-ink">
          Nastavi
        </h2>
        {mounted && position && (
          <>
            <p className="mt-1 text-[1.0625rem] text-ink">
              {position.surahName}, {position.ayahNumber}. ajet
            </p>
            <ButtonLink href={position.learnHref} variant="primary" className="mt-3">
              Nastavi učenje
            </ButtonLink>
          </>
        )}
      </section>

      <p data-home="first">
        <ButtonLink href="/learn/1" variant="primary">
          Počni od Fatihe
        </ButtonLink>
      </p>

      <ul className="divide-y divide-line border-y border-line">
        {topics.map((topic) => (
          <li key={topic.href}>
            <Link href={topic.href} className={ROW}>
              <span className="min-w-0 flex-1">
                <span className={ROW_TITLE}>{topic.title}</span>{" "}
                <span className={ROW_SUB}>{topic.sub}</span>
              </span>
              <ChevronRight className="h-[1.125rem] w-[1.125rem] shrink-0 text-ink-muted" strokeWidth={2} aria-hidden />
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="learn-ayah-heading">
        <h2 id="learn-ayah-heading" className="text-xl font-bold leading-tight text-ink">
          Ajet po ajet
        </h2>
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {shortSurahs.map((surah) => (
            <li key={surah.surahNumber}>
              {/* No prefetch: each learn page carries its whole surah. */}
              <Link href={`/learn/${surah.surahNumber}`} prefetch={false} className={ROW}>
                <span className="w-6 shrink-0 text-[0.8125rem] tabular-nums text-ink-muted" aria-hidden="true">
                  {surah.surahNumber}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={ROW_TITLE}>{surah.nameLatin}</span>{" "}
                  <span className={ROW_SUB}>{formatCount(surah.ayahCount, AYAH_FORMS)}</span>
                </span>{" "}
                <span className="font-arabic text-[1.375rem] text-ink" lang="ar" dir="rtl">
                  {surah.nameArabic}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3">
          <ButtonLink href="/surahs" variant="quiet" className="-ml-2">
            Sve sure
          </ButtonLink>
        </p>
      </section>
    </div>
  );
}
