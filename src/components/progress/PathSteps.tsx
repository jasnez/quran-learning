import Link from "next/link";
import { Check } from "lucide-react";
import type { PathStep } from "@/lib/progress/path";

/**
 * "Tvoj put" (Phase 4, D9): the four steps from the letters to the hatma, each a link. The number
 * is always in words under the name; a finished step is filled gold with a check, and its words
 * stay, because color alone says nothing to many readers.
 */
export function PathSteps({ steps }: { steps: PathStep[] }) {
  return (
    <ol className="grid grid-cols-4 gap-1.5">
      {steps.map((step, index) => (
        <li key={step.id} className="min-w-0">
          <Link
            href={step.href}
            className="flex h-full flex-col items-center gap-1 rounded-control py-1 text-center text-[0.8125rem] font-semibold text-ink transition-colors duration-press ease-standard hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-text"
          >
            <span
              aria-hidden="true"
              data-step-dot
              className={`grid h-[1.875rem] w-[1.875rem] place-items-center rounded-full border-2 border-gold text-xs font-bold tabular-nums ${
                step.done ? "bg-gold text-paper" : "bg-surface text-ink"
              }`}
            >
              {step.done ? <Check className="h-4 w-4" strokeWidth={2.5} /> : index + 1}
            </span>
            <span>{step.label}</span>{" "}
            {/* The words change after hydration ("5 lekcija" becomes "2 od 5 lekcija"). Their box
                has two lines of room and the step's whole width, so it never moves; the words are
                keyed, so they are replaced rather than re-centered in place. */}
            <span data-step-text className="block min-h-[2.5em] w-full font-normal leading-tight text-ink-muted">
              <span key={step.text}>{step.text}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
