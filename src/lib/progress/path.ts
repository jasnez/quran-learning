/**
 * "Tvoj put" (Phase 4, D9): four steps with their numbers, and the math behind them. Reading and
 * listening count together (ayahsDone). Nothing here is stored: every number is computed from the
 * progress map when it is shown.
 */
import surahsData from "@/data/surahs.json";
import { getAllJuz, getJuzByNumber } from "@/lib/data/juzUtils";
import { FINISHED_FORMS, formatCount } from "@/lib/format";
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

export function pathSteps(input: { map: ProgressMap; lessonsCompleted: number; lessonsTotal: number }): PathStep[] {
  const { map, lessonsCompleted, lessonsTotal } = input;
  const surahs = finishedSurahCount(map);
  const juz = finishedJuzCount(map);
  return [
    // The app stores nothing about harfovi, so the step is never finished (owner's answer O2).
    { id: "harfovi", label: "Harfovi", href: "/harfovi", text: `${HARF_COUNT} harfova`, done: false },
    {
      id: "tajwid",
      label: "Tedžvid",
      href: "/tajwid",
      text: `${lessonsCompleted} od ${lessonsTotal} lekcija`,
      done: lessonsTotal > 0 && lessonsCompleted >= lessonsTotal,
    },
    {
      id: "sure",
      label: "Sure",
      href: "/progress",
      text: formatCount(surahs, FINISHED_FORMS),
      done: surahs === AYAH_COUNTS.size,
    },
    {
      id: "hatma",
      label: "Hatma",
      href: "/surahs?view=juz",
      text: `${juz} od ${JUZ_COUNT} džuzeva`,
      done: juz === JUZ_COUNT,
    },
  ];
}
