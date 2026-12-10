"use client";

import { useEffect, useRef } from "react";
import { ALLAH_NAMES } from "@/lib/names/data";
import { preferredScrollBehavior } from "@/lib/scrollBehavior";
import { Button } from "@/components/ui";
import { PlayIcon, StopIcon } from "@/components/ui/icons";
import { NameRow } from "./NameRow";
import { useNamesPlayback, type NamesPlaybackError } from "./useNamesPlayback";

/** A refused play is not a network problem: only a load failure points at the internet. */
const ERROR_TEXT: Record<NamesPlaybackError, string> = {
  load: "Snimak se nije učitao. Provjeri internet i pokušaj ponovo.",
  refused: "Preglednik nije pustio snimak. Dodirni ponovo.",
};

/**
 * The 99 names as a list (Phase 4, D10): a tap on a row plays that name; "Pusti redom" plays
 * them one after another, and the list follows the name that sounds.
 */
export function NamesPageContent() {
  const { playingIndex, sequence, error, playOne, playAll, stop } = useNamesPlayback(ALLAH_NAMES.length);
  const listRef = useRef<HTMLUListElement>(null);

  // Only in a sequence: a name the reader tapped is already where they look.
  useEffect(() => {
    if (!sequence || playingIndex === null) return;
    listRef.current
      ?.querySelector('[data-playing="true"]')
      ?.scrollIntoView({ block: "nearest", behavior: preferredScrollBehavior() });
  }, [sequence, playingIndex]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {sequence ? (
          <Button variant="secondary" onClick={stop} leadingIcon={<StopIcon className="h-[1.125rem] w-[1.125rem]" />}>
            Zaustavi
          </Button>
        ) : (
          <Button onClick={playAll} leadingIcon={<PlayIcon className="h-[1.125rem] w-[1.125rem]" />}>
            Pusti redom
          </Button>
        )}
        {/* In the DOM from the start: a region mounted together with its text is often not announced. */}
        <p role="status" className={error ? "text-sm text-warning-text" : "sr-only"}>
          {error ? ERROR_TEXT[error] : null}
        </p>
      </div>
      <ul ref={listRef} aria-label="Allahova lijepa imena" className="mt-4 border-b border-line">
        {ALLAH_NAMES.map((name) => (
          <NameRow key={name.index} name={name} playing={playingIndex === name.index} onPlay={playOne} />
        ))}
      </ul>
    </div>
  );
}
