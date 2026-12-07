import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getAllTajwidLessons,
  getTajwidLessonBySlug,
} from "@/data/tajwid-lessons";
import { LessonSectionView, resolveExamples } from "@/components/tajwid/LessonSections";
import { TajwidQuiz } from "@/components/tajwid/TajwidQuiz";
import { WithArabic } from "@/components/ui/WithArabic";
import { EndNav } from "@/components/ui";
import { LessonProgressTracker } from "@/components/tajwid/LessonProgressTracker";

export async function generateStaticParams() {
  const lessons = await getAllTajwidLessons();
  return lessons.map((l) => ({ lessonId: l.slug }));
}

type LessonPageProps = {
  params: Promise<{ lessonId: string }>;
};

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { lessonId } = await params;
  const lesson = await getTajwidLessonBySlug(lessonId);
  if (!lesson) return { title: "Tedžvid lekcije" };
  return { title: `${lesson.title} | Tedžvid lekcije` };
}

export default async function LessonPage({ params }: LessonPageProps) {
  const { lessonId } = await params;
  const lesson = await getTajwidLessonBySlug(lessonId);
  if (!lesson) notFound();

  const all = await getAllTajwidLessons();
  const index = all.findIndex((l) => l.id === lesson.id);
  const prevLesson = index > 0 ? all[index - 1] : null;
  const nextLesson = index >= 0 && index < all.length - 1 ? all[index + 1] : null;

  const resolved = await resolveExamples(lesson);

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <LessonProgressTracker lessonSlug={lesson.slug} />
      <header className="mb-6 sm:mb-8">
        <p className="text-sm text-ink-muted">Tedžvid lekcija</p>
        <h1 className="mt-1 text-2xl font-read font-bold tracking-tight text-ink sm:text-3xl">
          {lesson.title}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          {lesson.subtitle}
        </p>
      </header>

      {lesson.sections.map((section, idx) => (
        <LessonSectionView key={idx} section={section} resolved={resolved} />
      ))}

      <section className="mb-8">
        <TajwidQuiz
          quiz={lesson.quiz}
          lessonSlug={lesson.slug}
          nextLessonSlug={nextLesson?.slug ?? null}
          nextLessonTitle={nextLesson?.title ?? null}
        />
      </section>

      <section className="mb-6 text-sm text-ink">
        <h2 className="text-base font-semibold text-ink">
          Sažetak
        </h2>
        <p className="mt-1">
          <WithArabic text={lesson.summary} />
        </p>
      </section>

      <EndNav
        label="Susjedne lekcije"
        prev={
          prevLesson
            ? { href: `/tajwid/${prevLesson.slug}`, kicker: "Prethodna lekcija", title: prevLesson.title }
            : undefined
        }
        next={
          nextLesson
            ? { href: `/tajwid/${nextLesson.slug}`, kicker: "Sljedeća lekcija", title: nextLesson.title }
            : undefined
        }
        all={{ href: "/tajwid", label: "Sve lekcije" }}
      />
    </div>
  );
}

