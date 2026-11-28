import { describe, expect, it } from "vitest";
import surahs from "@/data/surahs.json";
import { finishedJuzCount, finishedSurahCount, juzState, pathOverview, pathSteps, type ProgressMap } from "../path";

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const ayahCount = (surah: number) => surahs.find((s) => s.surahNumber === surah)!.ayahCount;
const whole = (surah: number) => ({ ayahsListened: range(1, ayahCount(surah)) });
const wholeSurahs = (from: number, to: number): ProgressMap =>
  Object.fromEntries(range(from, to).map((surah) => [surah, whole(surah)]));

describe("finishedSurahCount", () => {
  it("counts a surah whose every ayah was read or heard", () => {
    expect(finishedSurahCount({ 112: { ayahsListened: [1, 2], ayahsRead: [3, 4] } })).toBe(1);
  });

  it("does not count a surah with an ayah missing", () => {
    expect(finishedSurahCount({ 112: { ayahsListened: [1, 2], ayahsRead: [3] } })).toBe(0);
  });

  it("is 0 for an empty map and reads entries stored before reading was tracked", () => {
    expect(finishedSurahCount({})).toBe(0);
    expect(finishedSurahCount({ 112: { ayahsListened: new Set([1, 2, 3, 4]) } })).toBe(1);
  });

  it("ignores ayah numbers the surah does not have", () => {
    expect(finishedSurahCount({ 112: { ayahsListened: [1, 2, 3, 9] } })).toBe(0);
  });
});

describe("juzState", () => {
  it("is none for an empty map", () => {
    expect(juzState(30, {})).toBe("none");
  });

  it("is started with one ayah of the juz", () => {
    expect(juzState(30, { 78: { ayahsRead: [5] } })).toBe("started");
  });

  it("is done only when every ayah of the juz is in the union", () => {
    const all = wholeSurahs(78, 114);
    expect(juzState(30, all)).toBe("done");
    expect(juzState(30, { ...all, 114: { ayahsListened: [1, 2, 3, 4, 5] } })).toBe("started");
  });

  it("cuts the first and the last surah of a juz at its borders", () => {
    // Juz 1 is El-Fatiha 1-7 and El-Beqare 1-141.
    const juz1: ProgressMap = { 1: whole(1), 2: { ayahsRead: range(1, 141) } };
    expect(juzState(1, juz1)).toBe("done");
    expect(juzState(2, juz1)).toBe("none");
    expect(juzState(1, { 1: whole(1), 2: { ayahsRead: range(1, 140) } })).toBe("started");
    // An ayah of El-Beqare after 141 belongs to juz 2, not to juz 1.
    expect(juzState(1, { 2: { ayahsRead: [142] } })).toBe("none");
    expect(juzState(2, { 2: { ayahsRead: [142] } })).toBe("started");
  });

  it("rejects a juz number that does not exist", () => {
    expect(() => juzState(31, {})).toThrow(RangeError);
  });
});

describe("finishedJuzCount", () => {
  it("counts the finished juz", () => {
    expect(finishedJuzCount({})).toBe(0);
    expect(finishedJuzCount(wholeSurahs(78, 114))).toBe(1);
    expect(finishedJuzCount(wholeSurahs(1, 114))).toBe(30);
  });
});

describe("pathSteps", () => {
  const map: ProgressMap = { ...wholeSurahs(78, 114) };

  it("returns the four steps with their links and the number in text", () => {
    const steps = pathSteps({ map: { 1: whole(1), 112: whole(112), 113: whole(113), 114: whole(114) }, lessonsCompleted: 2, lessonsTotal: 5 });
    expect(steps.map((s) => [s.id, s.label, s.href, s.text, s.done])).toEqual([
      ["harfovi", "Harfovi", "/harfovi", "28 harfova", false],
      ["tajwid", "Tedžvid", "/tajwid", "2 od 5 lekcija", false],
      ["sure", "Sure", "/progress", "4 završene", false],
      ["hatma", "Hatma", "/surahs?view=juz", "0 od 30 džuzeva", false],
    ]);
  });

  it("counts a finished juz and its surahs", () => {
    const steps = pathSteps({ map, lessonsCompleted: 0, lessonsTotal: 5 });
    expect(steps[2].text).toBe("37 završenih");
    expect(steps[3].text).toBe("1 od 30 džuzeva");
  });

  it("says 0 with the right form when nothing is finished", () => {
    const steps = pathSteps({ map: {}, lessonsCompleted: 0, lessonsTotal: 5 });
    expect(steps.map((s) => s.text)).toEqual(["28 harfova", "0 od 5 lekcija", "0 završenih", "0 od 30 džuzeva"]);
    expect(steps.every((s) => !s.done)).toBe(true);
  });

  it("marks tajwid done at 5 of 5, and never harfovi", () => {
    const steps = pathSteps({ map: {}, lessonsCompleted: 5, lessonsTotal: 5 });
    expect(steps[1].done).toBe(true);
    expect(steps[0].done).toBe(false);
  });

  it("does not mark tajwid done when there are no lessons", () => {
    expect(pathSteps({ map: {}, lessonsCompleted: 0, lessonsTotal: 0 })[1].done).toBe(false);
  });

  it("marks sure and hatma done when the whole Quran is in the union", () => {
    const steps = pathSteps({ map: wholeSurahs(1, 114), lessonsCompleted: 0, lessonsTotal: 5 });
    expect(steps[2]).toMatchObject({ text: "114 završenih", done: true });
    expect(steps[3]).toMatchObject({ text: "30 od 30 džuzeva", done: true });
  });
});

describe("pathOverview", () => {
  it("says what the app holds, with the same steps and links, and nothing marked done", () => {
    const overview = pathOverview(5);
    const counted = pathSteps({ map: {}, lessonsCompleted: 0, lessonsTotal: 5 });
    expect(overview.map((s) => [s.id, s.label, s.href])).toEqual(counted.map((s) => [s.id, s.label, s.href]));
    expect(overview.map((s) => s.text)).toEqual(["28 harfova", "5 lekcija", "114 sura", "30 džuzeva"]);
    expect(overview.every((s) => !s.done)).toBe(true);
  });

  it("uses the right form for the number of lessons", () => {
    expect(pathOverview(1)[1].text).toBe("1 lekcija");
    expect(pathOverview(3)[1].text).toBe("3 lekcije");
  });
});
