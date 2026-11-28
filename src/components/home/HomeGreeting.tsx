"use client";

import { formatLongDate } from "@/lib/format";
import { useMounted } from "@/lib/useMounted";

/**
 * The top of the home page on a return visit (Phase 4, D6). The static HTML is built on another
 * day than the visit, so the date is written on the client; its line is there from the start.
 */
export function HomeGreeting() {
  const mounted = useMounted();
  return (
    <div>
      <h1 className="font-read text-[1.875rem] font-bold leading-[1.15] text-ink">Selam!</h1>
      <p data-home-date className="mt-0.5 min-h-[1.5em] text-[0.9375rem] leading-normal text-ink-muted">
        {mounted ? formatLongDate(new Date()) : null}
      </p>
    </div>
  );
}
