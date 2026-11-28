/**
 * "Tvoj put" (Phase 4, D9): four steps with their numbers, and the math behind them. Reading and
 * listening count together (ayahsDone). Nothing here is stored: every number is computed from the
 * progress map when it is shown.
 */
import surahsData from "@/data/surahs.json";
import { getAllJuz, getJuzByNumber } from "@/lib/data/juzUtils";
import { FINISHED_FORMS, LESSON_FORMS, SURAH_FORMS, formatCount } from "@/lib/format";
import { ayahsDone, type AyahSets } from "./ayahsDone";

/** The progress store's `surahProgressMap`, or any map of the same shape. */
export type ProgressMap = Record<number, AyahSets>;

const AYAH_COUNTS: ReadonlyMap<number, number> = new Map(surahsData.map((s) => [s.surahNumber, s.ayahCount]));
const JUZ_COUNT = 30;
const HARF_COUNT = 28;

/** How many of the ayahs from..to (inclusive) of one surah are done. */
function doneInRange(done: ReadonlySet<number>, from: number, to: number): number {
  let count = 0;
  for (let ayah = from; ayah <= to; ayah += 1) if (done.has(ayah)) count += 1;
  return count;
}

/** Surahs whose every ayah was read or heard. */
export function finishedSurahCount(map: ProgressMap): number {
  let finished = 0;
  for (const [surah, ayahCount] of AYAH_COUNTS) {
    const entry = map[surah];
    if (entry && doneInRange(ayahsDone(entry), 1, ayahCount) === ayahCount) finished += 1;
  }
  return finished;
}

export type JuzState = "done" | "started" | "none";

/** done: every ayah of the juz was read or heard; started: at least one. */
export function juzState(juz: number, map: ProgressMap): JuzState {
  const info = getJuzByNumber(juz);
  if (!info) throw new RangeError(`No juz ${juz}`);
  let total = 0;
  let done = 0;
  for (const surah of info.surahsIncluded) {
    const from = surah === info.startSurah ? info.startAyah : 1;
    const to = surah === info.endSurah ? info.endAyah : AYAH_COUNTS.get(surah)!;
    total += to - from + 1;
    const entry = map[surah];
    if (entry) done += doneInRange(ayahsDone(entry), from, to);
  }
  if (done === 0) return "none";
  return done === total ? "done" : "started";
}

export function finishedJuzCount(map: ProgressMap): number {
  return getAllJuz().filter((j) => juzState(j.juz, map) === "done").length;
}

export type PathStep = {
  id: "harfovi" | "tajwid" | "sure" | "hatma";
  label: string;
  href: string;
  /** The number, always in words too: "2 od 5 lekcija". */
  text: string;
  done: boolean;
};

/** The four steps, in order: what each is called and where it leads. */
const STEPS: readonly Pick<PathStep, "id" | "label" | "href">[] = [
  { id: "harfovi", label: "Harfovi", href: "/harfovi" },
  { id: "tajwid", label: "Tedžvid", href: "/tajwid" },
  { id: "sure", label: "Sure", href: "/progress" },
  { id: "hatma", label: "Hatma", href: "/surahs?view=juz" },
];

function steps(fill: Record<PathStep["id"], Pick<PathStep, "text" | "done">>): PathStep[] {
  return STEPS.map((step) => ({ ...step, ...fill[step.id] }));
}

/** The steps with what was done so far. */
export function pathSteps(input: { map: ProgressMap; lessonsCompleted: number; lessonsTotal: number }): PathStep[] {
  const { map, lessonsCompleted, lessonsTotal } = input;
  const surahs = finishedSurahCount(map);
  const juz = finishedJuzCount(map);
  return steps({
    // The app stores nothing about harfovi, so the step is never finished (owner's answer O2).
    harfovi: { text: `${HARF_COUNT} harfova`, done: false },
    tajwid: {
      text: `${lessonsCompleted} od ${lessonsTotal} lekcija`,
      done: lessonsTotal > 0 && lessonsCompleted >= lessonsTotal,
    },
    sure: { text: formatCount(surahs, FINISHED_FORMS), done: surahs === AYAH_COUNTS.size },
    hatma: { text: `${juz} od ${JUZ_COUNT} džuzeva`, done: juz === JUZ_COUNT },
  });
}

/**
 * The steps before anything was done (a first visit, D6): what the app holds, without counts of
 * the visitor's own. "0 od 30" would read as a score to someone who has not started.
 */
export function pathOverview(lessonsTotal: number): PathStep[] {
  return steps({
    harfovi: { text: `${HARF_COUNT} harfova`, done: false },
    tajwid: { text: formatCount(lessonsTotal, LESSON_FORMS), done: false },
    sure: { text: formatCount(AYAH_COUNTS.size, SURAH_FORMS), done: false },
    hatma: { text: `${JUZ_COUNT} džuzeva`, done: false },
  });
}
