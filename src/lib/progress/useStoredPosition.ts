"use client";

import { useEffect } from "react";
import surahsData from "@/data/surahs.json";
import { useProgressStore } from "@/store/progressStore";

export type StoredPosition = {
  surahNumber: number;
  ayahNumber: number;
  /** Today's name of the surah, not the one stored with the position. */
  surahName: string;
  mode: "reader" | "learning";
  /** ISO time of the last visit, or "". */
  timestamp: string;
  readerHref: string;
  learnHref: string;
};

/**
 * Where the visitor stopped, or null. It also keeps the root's data-has-progress (set before
 * paint by themeInitScript) in step with the store: pages that have a variant for a return visit
 * and one for a first visit show one of them by that attribute (globals.css, [data-home]).
 */
export function useStoredPosition(): StoredPosition | null {
  const surahNumber = useProgressStore((s) => s.lastSurahNumber);
  const ayahNumber = useProgressStore((s) => s.lastAyahNumber);
  const mode = useProgressStore((s) => s.lastMode);
  const storedName = useProgressStore((s) => s.lastSurahNameLatin ?? "");
  const timestamp = useProgressStore((s) => s.timestamp ?? "");
  const hasPosition = surahNumber >= 1;

  useEffect(() => {
    document.documentElement.toggleAttribute("data-has-progress", hasPosition);
  }, [hasPosition]);

  if (!hasPosition) return null;
  return {
    surahNumber,
    ayahNumber,
    surahName: surahsData.find((s) => s.surahNumber === surahNumber)?.nameLatin ?? storedName,
    mode,
    timestamp,
    readerHref: `/surah/${surahNumber}?ayah=${ayahNumber}`,
    learnHref: `/learn/${surahNumber}?ayah=${ayahNumber}`,
  };
}
