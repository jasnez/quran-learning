"use client";

import { useMemo } from "react";
import { pathOverview, pathSteps } from "@/lib/progress/path";
import { useMounted } from "@/lib/useMounted";
import { useProgressStore } from "@/store/progressStore";
import { PathSteps } from "./PathSteps";

/**
 * "Tvoj put" from the stored progress. Before anything was done, and in the static HTML, the
 * steps say what the app holds; after that, what was done.
 */
export function MyPath({ lessonSlugs }: { lessonSlugs: readonly string[] }) {
  const mounted = useMounted();
  const map = useProgressStore((s) => s.surahProgressMap);
  const lessons = useProgressStore((s) => s.tajwidLessonProgress);
  const hasPosition = useProgressStore((s) => s.lastSurahNumber >= 1);

  const steps = useMemo(() => {
    const lessonsTotal = lessonSlugs.length;
    if (!mounted) return pathOverview(lessonsTotal);
    // Only lessons that exist today: a slug stored from an older version is not counted.
    const lessonsCompleted = lessonSlugs.filter((slug) => lessons[slug]?.status === "completed").length;
    const started = hasPosition || lessonsCompleted > 0 || Object.keys(map).length > 0;
    return started ? pathSteps({ map, lessonsCompleted, lessonsTotal }) : pathOverview(lessonsTotal);
  }, [mounted, map, lessons, hasPosition, lessonSlugs]);

  return <PathSteps steps={steps} />;
}
