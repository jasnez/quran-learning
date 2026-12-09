import type { Metadata } from "next";
import { DuasPageContent } from "@/components/duas/DuasPageContent";

export const metadata: Metadata = {
  title: "Kur'anske dove",
  description:
    "Dove iz Kur'ana po kategorijama: za oprost, znanje, uputu, strpljenje, porodicu i Rabbena dove. Uz tačno mjesto u Kur'anu.",
};

export default function DuasPage() {
  return (
    <div className="mx-auto max-w-[42rem]">
      <h1 className="font-read text-[1.875rem] font-bold leading-[1.15] text-ink">Kur&apos;anske dove</h1>
      <p className="mb-6 mt-2 text-[0.9375rem] text-ink-muted">
        Dove iz Kur&apos;ana po temama, uz tačno mjesto u Kur&apos;anu (sura i ajet)
      </p>
      <DuasPageContent />
    </div>
  );
}
