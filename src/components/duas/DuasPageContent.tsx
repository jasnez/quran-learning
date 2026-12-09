"use client";

import { DUAS_BY_CATEGORY } from "@/lib/duas/data";
import { mergeConsecutiveDuas } from "@/lib/duas/mergeConsecutiveDuas";
import { CATEGORY_LABELS, CATEGORY_ORDER } from "@/lib/duas/categories";
import { DuaCard } from "./DuaCard";
import type { DuaCategory } from "@/types/duas";

type DuasPageContentProps = {
  /** When set, show only this category's duas (e.g. from /duas/forgiveness). */
  category?: DuaCategory;
};

export function DuasPageContent({ category }: DuasPageContentProps) {
  const categoriesToShow: DuaCategory[] = category
    ? [category]
    : CATEGORY_ORDER;

  return (
    <div className="space-y-10">
      {categoriesToShow.map((cat) => {
        const rawDuas = DUAS_BY_CATEGORY[cat];
        if (rawDuas.length === 0) return null;
        const duas = mergeConsecutiveDuas(rawDuas);
        return (
          <section
            key={cat}
            aria-labelledby={`duas-category-${cat}`}
          >
            <h2
              id={`duas-category-${cat}`}
              className="mb-4 text-xl font-bold leading-tight text-ink"
            >
              {CATEGORY_LABELS[cat]}
            </h2>
            <div className="space-y-4">
              {duas.map((dua) => (
                <div key={dua.id} className="w-full">
                  <DuaCard dua={dua} />
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
