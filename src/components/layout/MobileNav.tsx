"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useState, useRef, useEffect, useId } from "react";
import {
  Home,
  BookOpen,
  GraduationCap,
  HandHelping,
  MoreHorizontal,
  Search,
  Bookmark,
  Settings,
  BarChart3,
  type LucideIcon,
} from "lucide-react";
import { useSettingsOpen } from "@/contexts/SettingsOpenContext";
import { navSection, type NavSection } from "./navSections";

const TAB =
  "relative flex flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold leading-tight transition-colors duration-press ease-standard focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-text";
const TAB_CURRENT = "text-accent-text";
const TAB_IDLE = "text-ink-muted hover:text-ink";

/** The four places that are one tap away; the fifth tab, "Više", is a list. */
const TABS: readonly { href: string; label: string; section: NavSection; icon: LucideIcon }[] = [
  { href: "/", label: "Početna", section: "home", icon: Home },
  { href: "/surahs", label: "Sure", section: "surahs", icon: BookOpen },
  // Always the overview: a tab that lands somewhere else each time is hard to learn.
  { href: "/learn", label: "Učenje", section: "learn", icon: GraduationCap },
  { href: "/duas", label: "Dove", section: "duas", icon: HandHelping },
];

/** The current tab by shape, not only by color: a short bar on the top edge. */
function CurrentBar() {
  return (
    <span
      data-current-bar
      aria-hidden="true"
      className="absolute left-[30%] right-[30%] top-0 h-[3px] rounded-b-[3px] bg-accent-text"
    />
  );
}

export function MobileNav() {
  // The route tree, not the URL (see navSections). Null on the home page.
  const section = navSection(useSelectedLayoutSegment());
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const moreListId = useId();
  const { open: openSettings } = useSettingsOpen();
  const isMoreCurrent = section === "more";

  // "Više" is a disclosure of links, not role="menu" (QA section 5): Escape closes it and
  // returns focus to the button; tabbing out or clicking elsewhere closes it.
  useEffect(() => {
    if (!moreOpen) return;
    const close = () => setMoreOpen(false);
    const onDocClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) close();
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (moreRef.current?.contains(document.activeElement)) moreButtonRef.current?.focus();
      close();
    };
    document.addEventListener("click", onDocClick, true);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("click", onDocClick, true);
      document.removeEventListener("keydown", onEsc);
    };
  }, [moreOpen]);

  return (
    <nav
      role="navigation"
      aria-label="Mobilna navigacija"
      className="fixed bottom-0 left-0 right-0 z-bars flex h-[var(--bar-nav)] items-stretch border-t border-line bg-surface/95 backdrop-blur md:hidden"
    >
      {TABS.map(({ href, label, section: tabSection, icon: Icon }) => {
        const current = section === tabSection;
        return (
          <Link
            key={href}
            href={href}
            className={`${TAB} ${current ? TAB_CURRENT : TAB_IDLE}`}
            aria-current={current ? "page" : undefined}
          >
            {current && <CurrentBar />}
            <Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden />
            <span>{label}</span>
          </Link>
        );
      })}
      <div
        className="relative flex flex-1 flex-col"
        ref={moreRef}
        onBlur={(e) => {
          const next = e.relatedTarget as Node | null;
          if (next && !e.currentTarget.contains(next)) setMoreOpen(false);
        }}
      >
        <button
          ref={moreButtonRef}
          type="button"
          onClick={() => setMoreOpen((o) => !o)}
          aria-expanded={moreOpen}
          aria-controls={moreOpen ? moreListId : undefined}
          aria-label="Više opcija"
          aria-current={isMoreCurrent ? "page" : undefined}
          className={`${TAB} ${moreOpen || isMoreCurrent ? TAB_CURRENT : TAB_IDLE}`}
        >
          {isMoreCurrent && <CurrentBar />}
          <MoreHorizontal className="h-6 w-6" strokeWidth={1.75} aria-hidden />
          <span>Više</span>
        </button>
        {moreOpen && (
          <ul
            id={moreListId}
            aria-label="Više opcija"
            className="absolute bottom-full right-1 mb-2 w-60 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-lg"
          >
            {/* First: on a reading screen the header has no search icon on a phone. */}
            <MoreLink href="/search" icon={<Search className="h-4 w-4" />} onClick={() => setMoreOpen(false)}>
              Pretraga
            </MoreLink>
            <MoreLink
              href="/bookmarks"
              icon={<Bookmark className="h-4 w-4" />}
              onClick={() => setMoreOpen(false)}
            >
              Sačuvani ajeti
            </MoreLink>
            <MoreLink
              href="/progress"
              icon={<BarChart3 className="h-4 w-4" />}
              onClick={() => setMoreOpen(false)}
            >
              Napredak
            </MoreLink>
            <li>
              <button
                type="button"
                onClick={() => {
                  // The list closes, so this button cannot get focus back when the settings
                  // dialog closes; the dialog returns it to the element focused when it opened.
                  moreButtonRef.current?.focus();
                  setMoreOpen(false);
                  openSettings();
                }}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-ink hover:bg-surface-sunken"
              >
                <span className="text-ink-muted" aria-hidden>
                  <Settings className="h-4 w-4" />
                </span>
                <span>Postavke</span>
              </button>
            </li>
          </ul>
        )}
      </div>
    </nav>
  );
}

function MoreLink({
  href,
  icon,
  children,
  onClick,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        className="flex items-center gap-3 px-4 py-2.5 text-sm text-ink hover:bg-surface-sunken"
      >
        <span className="text-ink-muted" aria-hidden>
          {icon}
        </span>
        <span>{children}</span>
      </Link>
    </li>
  );
}
