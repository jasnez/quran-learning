"use client";

import { Suspense, useEffect, useMemo } from "react";
import { BookOpen } from "lucide-react";
import type { SurahSummary, Ayah } from "@/types/quran";
import { usePlayerStore } from "@/store/playerStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useProgressStore } from "@/store/progressStore";
import { useReaderPositionStore } from "@/store/readerPositionStore";
import { useChapterTimestamps } from "@/lib/audio/useChapterTimestamps";
import { playAyahFromMs } from "@/lib/audio/playFromWord";
import { TajwidTextRenderer } from "@/components/quran/TajwidTextRenderer";
import { AyahWordByWord } from "@/components/quran/AyahWordByWord";
import { AyahText } from "@/components/quran/AyahText";
import { Rosette } from "@/components/quran/Rosette";
import { useTajwidNotice } from "@/components/quran/useTajwidNotice";
import { EndNav } from "@/components/ui";
import { LearnBar } from "./LearnBar";
import { LearnModeUrlEffects } from "./LearnModeUrlEffects";

type SurahNavItem = { surahNumber: number; nameLatin: string; nameBosnian?: string };

type LearnModeContentProps = {
  surah: SurahSummary;
  ayahs: Ayah[];
  prevSurah?: SurahNavItem | null;
  nextSurah?: SurahNavItem | null;
};

/**
 * Ayah-by-ayah learning (Phase 4, D8): one ayah and nothing above it. The surah's name, the
 * ayah counter and the way back are in the app header; the controls are in the learn bar at the
 * bottom; the neighbouring surahs come only after the last ayah. Learning stops at the end of a
 * surah (owner's decision): nothing here navigates on its own.
 */
export function LearnModeContent({ surah, ayahs, prevSurah = null, nextSurah = null }: LearnModeContentProps) {
  const arabicFontSize = useSettingsStore((s) => s.arabicFontSize);
  const showTransliteration = useSettingsStore((s) => s.showTransliteration);
  const showTranslation = useSettingsStore((s) => s.showTranslation);
  const showTajwidColors = useSettingsStore((s) => s.showTajwidColors);

  const currentAyahId = usePlayerStore((s) => s.currentAyahId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const setQueue = usePlayerStore((s) => s.setQueue);
  const wordByWordMode = usePlayerStore((s) => s.wordByWordMode);
  const currentTimeMsStore = usePlayerStore((s) => s.currentTimeMs);
  const activeAudioSrc = usePlayerStore((s) => s.activeAudioSrc);

  const { byVerse: verseTimestamps, error: chapterDataError } = useChapterTimestamps(
    surah.surahNumber,
    wordByWordMode,
  );

  // The colors are seen here; their legend is in the settings sheet.
  useTajwidNotice();

  const currentIndex = useMemo(() => {
    const idx = ayahs.findIndex((a) => a.id === currentAyahId);
    return idx >= 0 ? idx : 0;
  }, [ayahs, currentAyahId]);

  const ayah = ayahs[currentIndex];
  const surahNumber = surah.surahNumber;
  const ayahNumber = ayah?.ayahNumber ?? 1;
  const isThisAyahPlaying = currentAyahId === ayah?.id && isPlaying;

  // The ayah learn mode opens at is chosen by LearnModeUrlEffects.
  useEffect(() => {
    if (ayahs.length > 0) setQueue(ayahs, "learn");
  }, [ayahs, setQueue]);

  useEffect(() => {
    if (surah?.surahNumber) useProgressStore.getState().addSurahVisited(surah.surahNumber);
  }, [surah?.surahNumber]);

  // The app header's counter ("12/30") shows the ayah being learned.
  useEffect(() => {
    useReaderPositionStore.getState().setAyahNumber(ayahNumber);
  }, [ayahNumber]);

  // Only once the player points at the ayah on screen: before that the first ayah is just a
  // placeholder, e.g. while learn mode is about to open at ?ayah=N.
  useEffect(() => {
    if (!ayah || ayah.id !== currentAyahId) return;
    const progress = useProgressStore.getState();
    progress.markAyahRead(surahNumber, ayah.ayahNumber);
    // "Nastavi učenje" follows the ayah being learned (QA P2-1).
    progress.updateLastPosition(surahNumber, ayah.ayahNumber, surah.nameLatin, "learning");
  }, [ayah, currentAyahId, surahNumber, surah.nameLatin]);

  const rosette = useMemo(
    () => <Rosette number={ayahNumber} filled={isThisAyahPlaying} />,
    [ayahNumber, isThisAyahPlaying],
  );
  // The learning screen sets the Arabic a step larger than the reader: 36 px at the default 28,
  // and 44 px from tablet width up.
  const arabicStyle = useMemo(
    () => ({ "--learn-arabic": `${arabicFontSize + 8}px` }) as React.CSSProperties,
    [arabicFontSize],
  );

  if (!ayah) {
    return (
      <div className="py-12 text-center" data-empty-state>
        <span
          className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-sunken text-ink-muted"
          data-empty-icon
          aria-hidden
        >
          <BookOpen className="h-6 w-6" strokeWidth={1.75} />
        </span>
        <p className="mt-4 text-ink-muted">Sura se nije učitala. Osvježi stranicu.</p>
      </div>
    );
  }

  const segments =
    ayah.tajwidSegments?.length > 0 ? ayah.tajwidSegments : [{ text: ayah.arabicText, rule: "normal" as const }];
  const arabicClass =
    "text-center text-[length:var(--learn-arabic)] md:text-[length:calc(var(--learn-arabic)+0.5rem)]";

  // The status regions stay in the DOM and only their text changes: a region mounted together
  // with its text is often not announced. Empty, they are sr-only, so no empty box shows.
  const wordDataFailed = wordByWordMode && chapterDataError;
  const surahFinished = currentIndex === ayahs.length - 1;

  return (
    <>
      {/* Own boundary: useSearchParams must not take the ayah out of the static HTML (P1-6). */}
      <Suspense fallback={null}>
        <LearnModeUrlEffects ayahs={ayahs} />
      </Suspense>

      {/* The surah's name is in the app header; this is the page's heading for screen readers. */}
      <h1 className="sr-only">Učenje: {surah.nameLatin}</h1>
      <p className="sr-only" aria-live="polite">
        Ajet {currentIndex + 1} od {ayahs.length}
      </p>

      <article aria-label={`${ayahNumber}. ajet`} data-learn-ayah>
        <AyahText
          align="center"
          arabic={
            wordByWordMode && !chapterDataError ? (
              <AyahWordByWord
                ayah={ayah}
                verse={verseTimestamps?.get(ayah.id)}
                currentTimeMs={currentAyahId === ayah.id && activeAudioSrc ? currentTimeMsStore : -1}
                showColors={showTajwidColors}
                onSeekMs={(ms) => playAyahFromMs(ayah, ayahs, ms, "learn")}
                className={arabicClass}
                style={arabicStyle}
                trailing={rosette}
              />
            ) : (
              <TajwidTextRenderer
                segments={segments}
                showColors={showTajwidColors}
                className={arabicClass}
                style={arabicStyle}
                trailing={rosette}
              />
            )
          }
          transliteration={showTransliteration ? ayah.transliteration : null}
          translation={showTranslation ? ayah.translationBosnian : null}
        />
        <p className={wordDataFailed ? "mt-4 text-center text-sm text-warning-text" : "sr-only"} role="status">
          {wordDataFailed ? "Praćenje riječi se nije učitalo. Provjeri internet i pokušaj ponovo." : null}
        </p>
      </article>

      <p className={surahFinished ? "mt-8 text-center text-sm text-ink-muted" : "sr-only"} role="status">
        {surahFinished ? "Sura je završena. Mašallah!" : null}
      </p>
      {surahFinished && (
        <EndNav
          label="Susjedne sure"
          prev={
            prevSurah
              ? { href: `/learn/${prevSurah.surahNumber}`, kicker: "Prethodna sura", title: prevSurah.nameLatin }
              : undefined
          }
          next={
            nextSurah
              ? { href: `/learn/${nextSurah.surahNumber}`, kicker: "Sljedeća sura", title: nextSurah.nameLatin }
              : undefined
          }
          all={{ href: "/surahs", label: "Sve sure" }}
        />
      )}

      <LearnBar surah={surah} ayahs={ayahs} currentIndex={currentIndex} />
    </>
  );
}
