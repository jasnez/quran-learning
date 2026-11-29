/**
 * @vitest-environment jsdom
 */
// QA P2-8: the bottom navigation showed no active tab on a surah page (/surah/2).
// The active tab comes from the route tree, like the Header back link: the static
// 404.html is served for unknown URLs such as /surah/115 (see HeaderHydration.test.tsx).
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { collectHydrationErrors } from "@/test-utils/hydration";
import { SettingsOpenProvider } from "@/contexts/SettingsOpenContext";
import { MobileNav } from "../MobileNav";

const route = vi.hoisted(() => ({ pathname: "/", segment: null as string | null }));

vi.mock("next/navigation", async (orig) => ({
  ...((await orig()) as Record<string, unknown>),
  usePathname: () => route.pathname,
  useSelectedLayoutSegment: () => route.segment,
}));

const nav = (
  <SettingsOpenProvider>
    <MobileNav />
  </SettingsOpenProvider>
);

function currentTab(): string | null {
  return document.querySelector("nav [aria-current='page']")?.textContent ?? null;
}

afterEach(() => cleanup());

describe("MobileNav active tab", () => {
  it.each([
    ["/surahs", "surahs"],
    ["/surah/2", "surah"],
    ["/juz/1", "juz"],
  ])("marks Sure as current on %s", (pathname, segment) => {
    route.pathname = pathname;
    route.segment = segment;
    render(nav);
    expect(currentTab()).toBe("Sure");
  });

  it("marks Početna as current on the home page", () => {
    route.pathname = "/";
    route.segment = null;
    render(nav);
    expect(currentTab()).toBe("Početna");
  });

  it("marks no tab on the 404 page and hydrates it at an unknown /surah/ URL", async () => {
    route.pathname = "/_not-found";
    route.segment = "/_not-found";
    const errors = await collectHydrationErrors(nav, {
      beforeHydrate: () => {
        route.pathname = "/surah/115";
      },
    });
    expect(errors).toEqual([]);
    render(nav);
    expect(screen.getByRole("navigation", { name: "Mobilna navigacija" })).toBeInTheDocument();
    expect(currentTab()).toBeNull();
  });
});

// On a phone's reading screen the header gives the search icon's place to settings (Phase 4, D3),
// so search must be reachable from the tab bar: first in "Više".
describe("MobileNav search", () => {
  it("lists Pretraga first in Više, leading to the search page", async () => {
    route.pathname = "/surah/2";
    route.segment = "surah";
    render(nav);
    const user = (await import("@testing-library/user-event")).default;
    await user.click(screen.getByRole("button", { name: "Više opcija" }));
    const links = screen.getByRole("list", { name: "Više opcija" }).querySelectorAll("a, button");
    expect(links[0]).toHaveTextContent("Pretraga");
    expect(screen.getByRole("link", { name: "Pretraga" })).toHaveAttribute("href", "/search");
  });

  it("marks Više as current on the search page", () => {
    route.pathname = "/search";
    route.segment = "search";
    render(nav);
    expect(currentTab()).toBe("Više");
  });
});

// Phase 4, D7: the "Učenje" tab always opens /learn, and everything that is learning marks it;
// "Više" holds what is not one of the four places, and marks itself for those.
describe("MobileNav sections (Phase 4, D7)", () => {
  it("links Učenje to the learn overview", () => {
    route.segment = null;
    render(nav);
    expect(screen.getByRole("link", { name: "Učenje" })).toHaveAttribute("href", "/learn");
  });

  it.each(["learn", "tajwid", "harfovi", "names"])("marks Učenje as current on /%s", (segment) => {
    route.segment = segment;
    render(nav);
    expect(currentTab()).toBe("Učenje");
  });

  it.each(["bookmarks", "progress", "search", "settings"])("marks Više as current on /%s", (segment) => {
    route.segment = segment;
    render(nav);
    expect(currentTab()).toBe("Više");
  });

  it("marks Dove as current on the duas pages", () => {
    route.segment = "duas";
    render(nav);
    expect(currentTab()).toBe("Dove");
  });

  it("shows the current tab by shape too: accent text and a 3 px bar on top", () => {
    route.segment = "surahs";
    render(nav);
    const current = document.querySelector("nav [aria-current='page']")!;
    expect(current).toHaveClass("text-accent-text");
    const bar = current.querySelector("[data-current-bar]")!;
    expect(bar).toHaveClass("h-[3px]", "bg-accent-text", "top-0");
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(document.querySelectorAll("nav [data-current-bar]")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Početna" })).not.toHaveClass("text-accent-text");
  });

  it("keeps the bar's height on the token and sets the labels at 12 px semibold", () => {
    route.segment = null;
    render(nav);
    const bar = screen.getByRole("navigation", { name: "Mobilna navigacija" });
    expect(bar).toHaveClass("h-[var(--bar-nav)]");
    const tabs = bar.querySelectorAll(":scope > a, :scope > div > button");
    expect(tabs).toHaveLength(5);
    for (const tab of tabs) {
      expect(tab).toHaveClass("text-xs", "font-semibold");
      expect(tab.querySelector("svg")).toHaveClass("h-6", "w-6");
    }
  });

  it("Više lists Pretraga, Sačuvani ajeti, Napredak and Postavke, and none of the learning links", async () => {
    route.segment = null;
    render(nav);
    const user = (await import("@testing-library/user-event")).default;
    await user.click(screen.getByRole("button", { name: "Više opcija" }));
    const list = screen.getByRole("list", { name: "Više opcija" });
    expect([...list.querySelectorAll("a, button")].map((el) => el.textContent)).toEqual([
      "Pretraga",
      "Sačuvani ajeti",
      "Napredak",
      "Postavke",
    ]);
    expect(list.querySelectorAll("li")).toHaveLength(4);
  });
});

// QA section 5: "Više" is a disclosure of links, not role="menu".
describe("MobileNav Više disclosure", () => {
  it("Escape closes the list and returns focus to the Više button", async () => {
    route.segment = null;
    const user = (await import("@testing-library/user-event")).default.setup();
    render(nav);
    const more = screen.getByRole("button", { name: "Više opcija" });
    await user.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(more).not.toHaveAttribute("aria-haspopup");
    await user.tab();
    // The first item: search, which a phone reading screen has nowhere else.
    expect(screen.getByRole("link", { name: "Pretraga" })).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("list", { name: "Više opcija" })).not.toBeInTheDocument();
    expect(more).toHaveFocus();
  });

  // The list closes when settings open, so the item itself cannot get focus back; the dialog
  // returns focus to whatever had it when it opened, which must be the Više button.
  it("Postavke focuses the Više button before it opens the settings dialog", async () => {
    route.segment = null;
    const user = (await import("@testing-library/user-event")).default.setup();
    const { useSettingsOpen } = await import("@/contexts/SettingsOpenContext");
    function SettingsState() {
      const { isOpen } = useSettingsOpen();
      return <output data-testid="settings-state">{isOpen ? "open" : "closed"}</output>;
    }
    render(
      <SettingsOpenProvider>
        <MobileNav />
        <SettingsState />
      </SettingsOpenProvider>,
    );
    const more = screen.getByRole("button", { name: "Više opcija" });
    await user.click(more);
    await user.click(screen.getByRole("button", { name: "Postavke" }));

    expect(screen.getByTestId("settings-state")).toHaveTextContent("open");
    expect(screen.queryByRole("list", { name: "Više opcija" })).not.toBeInTheDocument();
    expect(more).toHaveFocus();
  });
});
