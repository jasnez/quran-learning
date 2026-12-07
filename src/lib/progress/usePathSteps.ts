"use client";

import { useMemo } from "react";
import { useMounted } from "@/lib/useMounted";
import { useProgressStore } from "@/store/progressStore";
import { pathOverview, pathSteps, type PathStep } from "./path";

/**
 * The steps of "Tvoj put" from the stored progress. Before anything was done, and in the static
 * HTML, they say what the app holds ("5 lekcija"); after that, what was done ("2 od 5 lekcija").
 */
export function usePathSteps(lessonSlugs: readonly string[]): PathStep[] {
  const mounted = useMounted();
  const map = useProgressStore((s) => s.surahProgressMap);
  const lessons = useProgressStore((s) => s.tajwidLessonProgress);
  const hasPosition = useProgressStore((s) => s.lastSurahNumber >= 1);

  return useMemo(() => {
    const lessonsTotal = lessonSlugs.length;
    if (!mounted) return pathOverview(lessonsTotal);
    // Only lessons that exist today: a slug stored from an older version is not counted.
    const lessonsCompleted = lessonSlugs.filter((slug) => lessons[slug]?.status === "completed").length;
    const started = hasPosition || lessonsCompleted > 0 || Object.keys(map).length > 0;
    return started ? pathSteps({ map, lessonsCompleted, lessonsTotal }) : pathOverview(lessonsTotal);
  }, [mounted, map, lessons, hasPosition, lessonSlugs]);
}
