/**
 * Which of the app's places a page belongs to (Phase 4, D7). The tab bar and the header mark the
 * current place from this, so they always agree.
 *
 * The key is the top segment of the route tree (useSelectedLayoutSegment), not the URL: the
 * static 404.html is served for unknown URLs, and the URL would mark a place the server HTML
 * does not mark.
 */
export type NavSection = "home" | "surahs" | "learn" | "duas" | "more";

const SECTION_OF: Readonly<Record<string, NavSection>> = {
  surahs: "surahs",
  surah: "surahs",
  juz: "surahs",
  learn: "learn",
  tajwid: "learn",
  harfovi: "learn",
  names: "learn",
  duas: "duas",
  bookmarks: "more",
  progress: "more",
  search: "more",
  settings: "more",
};

/** Null for pages outside the five places (about, sources, contact, the 404 page). */
export function navSection(segment: string | null): NavSection | null {
  if (segment === null) return "home";
  return SECTION_OF[segment] ?? null;
}
