import { getAllSurahs } from "@/lib/data";
import { getAllTajwidLessons } from "@/data/tajwid-lessons";
import { ProgressContent } from "@/components/progress/ProgressContent";

export const metadata = {
  title: "Napredak",
  description: "Pregled napretka učenja Kur'ana",
};

export default async function ProgressPage() {
  const [surahs, lessons] = await Promise.all([getAllSurahs(), getAllTajwidLessons()]);

  return (
    <article className="mx-auto max-w-[42rem]">
      <ProgressContent surahs={surahs} lessonSlugs={lessons.map((lesson) => lesson.slug)} />
    </article>
  );
}
