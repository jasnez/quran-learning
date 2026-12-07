/**
 * @vitest-environment jsdom
 *
 * One map from the route to the app's place (Phase 4, D7): the tab bar and the desktop header
 * mark the current place from it, so they cannot disagree.
 */
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SettingsOpenProvider } from "@/contexts/SettingsOpenContext";
import { Header } from "../Header";
import { navSection } from "../navSections";

const route = vi.hoisted(() => ({ segment: null as string | null }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSelectedLayoutSegment: () => route.segment,
  useParams: () => ({}),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/store/playerStore", () => {
  const state = { activeAudioSrc: null, isPlaying: false, resume: () => {}, pause: () => {} };
  return { usePlayerStore: (sel: (s: typeof state) => unknown) => sel(state) };
});

afterEach(cleanup);

describe("navSection", () => {
  it.each([
    [null, "home"],
    ["surahs", "surahs"],
    ["surah", "surahs"],
    ["juz", "surahs"],
    ["learn", "learn"],
    ["tajwid", "learn"],
    ["harfovi", "learn"],
    ["names", "learn"],
    ["duas", "duas"],
    ["bookmarks", "more"],
    ["progress", "more"],
    ["search", "more"],
    ["settings", "more"],
  ])("segment %s is in %s", (segment, section) => {
    expect(navSection(segment)).toBe(section);
  });

  it.each(["about", "sources", "contact", "/_not-found"])("segment %s is in none of the places", (segment) => {
    expect(navSection(segment)).toBeNull();
  });
});

describe("Header: the current place", () => {
  const current = () =>
    [...screen.getByRole("navigation", { name: "Glavna navigacija" }).querySelectorAll("a[aria-current='page']")].map(
      (a) => a.textContent,
    );

  function renderAt(segment: string | null) {
    route.segment = segment;
    render(
      <SettingsOpenProvider>
        <Header />
      </SettingsOpenProvider>,
    );
  }

  it.each([
    ["surahs", "Sure"],
    ["tajwid", "Učenje"],
    ["names", "Učenje"],
    ["duas", "Dove"],
    ["progress", "Napredak"],
  ])("on /%s marks %s", (segment, label) => {
    renderAt(segment);
    expect(current()).toEqual([label]);
    expect(screen.getByRole("link", { name: label })).toHaveClass("text-accent-text");
  });

  it.each([null, "search", "about", "/_not-found"])("on %s marks none of the links", (segment) => {
    renderAt(segment);
    expect(current()).toEqual([]);
    expect(screen.getByRole("link", { name: "Sure" })).toHaveClass("text-ink-muted");
  });
});
