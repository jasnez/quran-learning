import { notFound } from "next/navigation";
import { getSurahByNumber } from "@/lib/data";
import { surahNameWithCommon } from "@/lib/quran/surahNames";
import { LearnModeContent } from "@/components/learn/LearnModeContent";

export function generateStaticParams() {
  return Array.from({ length: 114 }, (_, i) => ({ surahId: String(i + 1) }));
}

type PageProps = { params: Promise<{ surahId: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { surahId } = await params;
  const n = parseInt(surahId, 10);
  if (Number.isNaN(n) || n < 1 || n > 114) {
    return { title: "Učenje" };
  }
  try {
    const { surah } = await getSurahByNumber(n);
    return {
      title: `Učenje: ${surah.nameLatin}`,
      description: `Učenje sure ${surahNameWithCommon(surah)} ajet po ajet`,
    };
  } catch {
    return { title: "Učenje" };
  }
}

export default async function LearnPage({ params }: PageProps) {
  const { surahId } = await params;
  const surahNumber = parseInt(surahId, 10);

  if (Number.isNaN(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    notFound();
    return null;
  }

  let detail;
  try {
    detail = await getSurahByNumber(surahNumber);
  } catch {
    notFound();
    return null;
  }

  const { surah } = detail;
  const { ayahs } = detail;

  // Prethodna / sljedeća sura za navigaciju
  let prevSurah: { surahNumber: number; nameLatin: string; nameBosnian?: string } | null = null;
  let nextSurah: { surahNumber: number; nameLatin: string; nameBosnian?: string } | null = null;
  if (surahNumber > 1) {
    try {
      const prev = await getSurahByNumber(surahNumber - 1);
      prevSurah = { surahNumber: prev.surah.surahNumber, nameLatin: prev.surah.nameLatin, nameBosnian: prev.surah.nameBosnian };
    } catch {
      // ignore
    }
  }
  if (surahNumber < 114) {
    try {
      const next = await getSurahByNumber(surahNumber + 1);
      nextSurah = { surahNumber: next.surah.surahNumber, nameLatin: next.surah.nameLatin, nameBosnian: next.surah.nameBosnian };
    } catch {
      // ignore
    }
  }

  return (
    // One ayah, centered in what is left between the header and the learn bar (the shell's own
    // vertical padding is 3rem, 4rem from md); a long ayah grows downwards and the page scrolls.
    <div className="mx-auto flex min-h-[calc(100dvh-var(--bar-header)-var(--bars-bottom)-3rem)] max-w-[42rem] flex-col justify-center md:min-h-[calc(100dvh-var(--bar-header)-var(--bars-bottom)-4rem)]">
      <LearnModeContent surah={surah} ayahs={ayahs} prevSurah={prevSurah} nextSurah={nextSurah} />
    </div>
  );
}
