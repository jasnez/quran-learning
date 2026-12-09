"use client";

import { useEffect } from "react";
import { Bookmark, ChevronLeft, ChevronRight, Repeat, Repeat1 } from "lucide-react";
import type { Ayah, SurahSummary } from "@/types/quran";
import * as audioManager from "@/lib/audio/audioManager";
import { continueNow, registerLearnBar, useAwaiting } from "@/lib/audio/pendingAdvance";
import { hasBookmark, useBookmarkStore } from "@/store/bookmarkStore";
import { usePlayerStore } from "@/store/playerStore";
import { useProgressStore } from "@/store/progressStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useToastStore } from "@/store/toastStore";
import { FilterChip } from "@/components/ui";
import { PauseIcon, PlayIcon, SkipNextIcon } from "@/components/ui/icons";

const ICON_BUTTON =
  "flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-press ease-standard hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text aria-disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent";
const MAIN_BUTTON =
  "flex h-12 items-center justify-center rounded-full bg-accent text-on-accent transition-colors duration-press ease-standard hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text";

const REPEAT_WORD = { off: "isključeno", surah: "sura", ayah: "ajet" } as const;

type LearnBarProps = {
  surah: SurahSummary;
  ayahs: Ayah[];
  /** Index in `ayahs` of the ayah on screen. */
  currentIndex: number;
};

/**
 * The bar of the learning screen (Phase 4, D8), fixed above the tab bar. On this screen it is
 * the player: it holds what the screen's own controls and the global player bar had, so one bar
 * is shown, not two. The audio logic stays in AudioPlayer, which hides its own bar while this
 * one is in the page and says when it waits between two ayahs (lib/audio/pendingAdvance).
 */
export function LearnBar({ surah, ayahs, currentIndex }: LearnBarProps) {
  const ayah = ayahs[currentIndex];
  const surahNumber = surah.surahNumber;
  const ayahNumber = ayah.ayahNumber;

  const currentAyahId = usePlayerStore((s) => s.currentAyahId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const setQueue = usePlayerStore((s) => s.setQueue);
  const play = usePlayerStore((s) => s.play);
  const pause = usePlayerStore((s) => s.pause);
  const goToAyah = usePlayerStore((s) => s.goToAyah);
  const wordByWordMode = usePlayerStore((s) => s.wordByWordMode);
  const setWordByWordMode = usePlayerStore((s) => s.setWordByWordMode);

  const showTransliteration = useSettingsStore((s) => s.showTransliteration);
  const showTranslation = useSettingsStore((s) => s.showTranslation);
  const repeatMode = useSettingsStore((s) => s.repeatMode);
  const toggleTransliteration = useSettingsStore((s) => s.toggleTransliteration);
  const toggleTranslation = useSettingsStore((s) => s.toggleTranslation);
  const cycleRepeatMode = useSettingsStore((s) => s.cycleRepeatMode);

  const bookmarked = useBookmarkStore((s) => hasBookmark(s.bookmarks, surahNumber, ayahNumber));
  const toggleBookmark = useBookmarkStore((s) => s.toggleBookmark);
  const showToast = useToastStore((s) => s.showToast);
  const awaiting = useAwaiting();

  // The player hides its own bar while this one is here; the root's attribute lets the page end
  // above this bar also where :has() is missing (globals.css, --bar-learn).
  useEffect(() => {
    const leave = registerLearnBar();
    const root = document.documentElement;
    root.setAttribute("data-has-learn-bar", "");
    return () => {
      root.removeAttribute("data-has-learn-bar");
      leave();
    };
  }, []);

  const isThisAyahPlaying = currentAyahId === ayah.id && isPlaying;
  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex < ayahs.length - 1;

  const handlePlayPause = () => {
    if (isThisAyahPlaying) {
      pause();
      return;
    }
    // Prime the audio element on the direct user gesture (mobile autoplay policies); the source
    // itself is loaded by AudioPlayer's effect, so a rejection here is expected and harmless.
    void audioManager.play()?.catch?.(() => {});
    setQueue(ayahs, "learn");
    play(ayah);
    useProgressStore.getState().updateLastPosition(surahNumber, ayahNumber, surah.nameLatin, "learning");
  };

  const handleBookmark = () => {
    const wasBookmarked = bookmarked;
    toggleBookmark(surahNumber, ayahNumber, surah.nameLatin, ayah.arabicText, ayah.translationBosnian);
    showToast(wasBookmarked ? `${ayahNumber}. ajet je uklonjen iz sačuvanih.` : `${ayahNumber}. ajet je sačuvan.`);
  };

  const RepeatIcon = repeatMode === "ayah" ? Repeat1 : Repeat;

  return (
    <div
      role="region"
      aria-label="Kontrole učenja"
      data-learn-bar
      className="fixed left-0 right-0 bottom-[var(--bar-nav-now)] z-player h-[var(--bar-learn)] border-t border-line bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/90"
    >
      {/* How far the surah is; the header says it in numbers. */}
      <div
        data-learn-progress
        aria-hidden="true"
        className="absolute left-0 top-[-1px] h-[3px] rounded-r-[3px] bg-accent-text transition-[width] duration-sheet ease-standard"
        style={{ width: `${((currentIndex + 1) / ayahs.length) * 100}%` }}
      />
      <div className="mx-auto max-w-[42rem] px-3 pt-2">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center">
          <div>
            {/* Three states, said in the name: not an on/off toggle. */}
            <button
              type="button"
              className={`${ICON_BUTTON} ${repeatMode === "off" ? "text-ink-muted hover:text-ink" : "text-accent-text"}`}
              aria-label={`Ponavljanje: ${REPEAT_WORD[repeatMode]}`}
              onClick={cycleRepeatMode}
            >
              <RepeatIcon className="h-[1.375rem] w-[1.375rem]" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              className={`${ICON_BUTTON} text-ink-muted hover:text-ink`}
              aria-label="Prethodni ajet"
              // Off at the first ayah with aria-disabled, not disabled: a disabled button drops
              // the keyboard's focus to the page, in the middle of learning.
              aria-disabled={canGoPrev ? undefined : true}
              // Navigation, not listening: audio starts only if it was already playing (QA P2-2).
              onClick={() => canGoPrev && goToAyah(ayahs[currentIndex - 1])}
            >
              <ChevronLeft className="h-[1.625rem] w-[1.625rem]" strokeWidth={2} aria-hidden />
            </button>
            {awaiting ? (
              <button
                type="button"
                className={`${MAIN_BUTTON} gap-1.5 px-4 text-sm font-semibold`}
                // The seconds shown on the button are part of its name (label in name).
                aria-label={awaiting.countdown != null ? `Nastavi na sljedeći ajet, ${awaiting.countdown}s` : "Nastavi na sljedeći ajet"}
                onClick={continueNow}
              >
                <span className="tabular-nums">{awaiting.countdown != null ? `${awaiting.countdown}s` : "Nastavi"}</span>
                <SkipNextIcon className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                className={`${MAIN_BUTTON} w-12`}
                aria-label={isThisAyahPlaying ? "Pauziraj" : "Pusti ajet"}
                onClick={handlePlayPause}
              >
                {isThisAyahPlaying ? <PauseIcon /> : <PlayIcon />}
              </button>
            )}
            <button
              type="button"
              className={`${ICON_BUTTON} text-ink-muted hover:text-ink`}
              aria-label="Sljedeći ajet"
              aria-disabled={canGoNext ? undefined : true}
              onClick={() => canGoNext && goToAyah(ayahs[currentIndex + 1])}
            >
              <ChevronRight className="h-[1.625rem] w-[1.625rem]" strokeWidth={2} aria-hidden />
            </button>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              className={`${ICON_BUTTON} ${bookmarked ? "text-accent-text" : "text-ink-muted hover:text-ink"}`}
              // The same names as the reader's save button.
              aria-label={bookmarked ? `Ukloni ${ayahNumber}. ajet iz sačuvanih` : `Sačuvaj ${ayahNumber}. ajet`}
              onClick={handleBookmark}
            >
              <Bookmark
                className="h-[1.375rem] w-[1.375rem]"
                strokeWidth={1.75}
                fill={bookmarked ? "currentColor" : "none"}
                aria-hidden
              />
            </button>
          </div>
        </div>
        <div role="group" aria-label="Opcije učenja" className="mt-1.5 flex justify-center gap-2">
          <FilterChip pressed={wordByWordMode} onToggle={() => setWordByWordMode(!wordByWordMode)}>
            Riječ po riječ
          </FilterChip>
          <FilterChip pressed={showTransliteration} onToggle={toggleTransliteration}>
            Transkripcija
          </FilterChip>
          <FilterChip pressed={showTranslation} onToggle={toggleTranslation}>
            Prijevod
          </FilterChip>
        </div>
      </div>
    </div>
  );
}
