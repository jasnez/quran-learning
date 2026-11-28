"use client";

import { usePathSteps } from "@/lib/progress/usePathSteps";
import { PathSteps } from "./PathSteps";

/** "Tvoj put" from the stored progress (see usePathSteps). */
export function MyPath({ lessonSlugs }: { lessonSlugs: readonly string[] }) {
  return <PathSteps steps={usePathSteps(lessonSlugs)} />;
}
