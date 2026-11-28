import type { Metadata } from "next";
import { getAllSurahs } from "@/lib/data";
import { getAllTajwidLessons } from "@/data/tajwid-lessons";
import { LearnOverview } from "@/components/learn/LearnOverview";

export const metadata: Metadata = {
  title: "Učenje",
};

/** The short surahs a beginner starts with, as on the home page. */
const SHORT_SURAHS = [1, 112, 113, 114];

export default async function LearnPage() {
  const [allSurahs, lessons] = await Promise.all([getAllSurahs(), getAllTajwidLessons()]);
  const byNumber = new Map(allSurahs.map((s) => [s.surahNumber, s]));
  const shortSurahs = SHORT_SURAHS.flatMap((n) => byNumber.get(n) ?? []);

  return <LearnOverview shortSurahs={shortSurahs} lessonSlugs={lessons.map((lesson) => lesson.slug)} />;
}
