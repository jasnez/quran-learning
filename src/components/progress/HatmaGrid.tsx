import Link from "next/link";
import { Check } from "lucide-react";
import { getAllJuz } from "@/lib/data/juzUtils";
import { juzState, type JuzState, type ProgressMap } from "@/lib/progress/path";

const STATE_WORDS: Record<JuzState, string> = {
  done: "završen",
  started: "u toku",
  none: "nije započet",
};

// The state by shape, not only by color: a plain border, a thicker gold border, and a gold
// border with a wash and a check. The number stays ink on all three (gold under it is a wash,
// not a fill: paper on gold is 3:1, too little for a number).
const STATE_CLASSES: Record<JuzState, string> = {
  none: "border border-line-strong",
  started: "border-2 border-gold",
  done: "border-2 border-gold bg-gold/20",
};

/**
 * "Hatma" (Phase 4, D9): thirty cells, one per juz, each a link to that juz. A juz is finished
 * when every ayah of it was read or heard (lib/progress/path).
 */
export function HatmaGrid({ map }: { map: ProgressMap }) {
  return (
    <ol aria-label="Hatma" className="grid grid-cols-6 gap-2 sm:grid-cols-10">
      {getAllJuz().map(({ juz }) => {
        const state = juzState(juz, map);
        return (
          <li key={juz}>
            <Link
              href={`/juz/${juz}`}
              className={`relative flex min-h-11 items-center justify-center rounded-control text-sm font-semibold tabular-nums text-ink transition-colors duration-press ease-standard hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text ${STATE_CLASSES[state]}`}
            >
              <span aria-hidden="true">{juz}</span>
              {state === "done" && (
                <Check className="absolute right-0.5 top-0.5 h-3 w-3" strokeWidth={3} aria-hidden="true" />
              )}
              <span className="sr-only">
                {juz}. džuz, {STATE_WORDS[state]}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
