import { getAllSurahs } from "@/lib/data";
import { getAllTajwidLessons } from "@/data/tajwid-lessons";
import { ContinueCard } from "@/components/home/ContinueCard";
import { DailyDuaSection } from "@/components/home/DailyDuaSection";
import { HomeGreeting } from "@/components/home/HomeGreeting";
import { ShortSurahsSection } from "@/components/home/ShortSurahsSection";
import { MyPath } from "@/components/progress/MyPath";
import { ButtonLink } from "@/components/ui";

/**
 * Home (Phase 4, D6). Both variants are in the static HTML: the greeting with "Nastavi" of a
 * return visit and the intro of a first one. The root's data-has-progress, set before the first
 * paint by themeInitScript, shows one of them (globals.css hides the other), so someone who
 * comes back never sees the intro first.
 */
export default async function Home() {
  const [allSurahs, lessons] = await Promise.all([getAllSurahs(), getAllTajwidLessons()]);

  return (
    <article className="mx-auto flex max-w-[42rem] flex-col gap-6">
      <div data-home="returning" className="flex flex-col gap-4">
        <HomeGreeting />
        <ContinueCard />
      </div>

      <section data-home="first" aria-labelledby="hero-title">
        <h1 id="hero-title" className="font-read text-[1.875rem] font-bold leading-[1.15] text-ink md:text-4xl">
          Uči Kur&apos;an od elifa do hatme
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted md:text-lg">
          Arapski tekst, transkripcija po pravilima Rijaseta IZ BiH, Korkutov prijevod i učač Mishary Alafasy, ajet po ajet.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/learn/1" variant="primary" size="md">
            Počni od Fatihe
          </ButtonLink>
          <ButtonLink href="/surahs" variant="secondary" size="md">
            Sve sure
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="path-heading">
        <h2 id="path-heading" className="text-xl font-bold leading-tight text-ink">
          Tvoj put
        </h2>
        <div className="mt-3">
          <MyPath lessonSlugs={lessons.map((lesson) => lesson.slug)} />
        </div>
      </section>

      <DailyDuaSection />

      <ShortSurahsSection allSurahs={allSurahs} />
    </article>
  );
}
