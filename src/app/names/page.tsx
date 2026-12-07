import type { Metadata } from "next";
import { NamesPageContent } from "@/components/names/NamesPageContent";

export const metadata: Metadata = {
  title: "Allahova lijepa imena",
  description:
    "El-Esmāʼul-Ḥusnā: 99 Allahovih lijepih imena s arapskim tekstom, transkripcijom i prijevodom.",
};

export default function NamesPage() {
  return (
    <div className="mx-auto max-w-[42rem]">
      <h1 className="font-read text-[1.875rem] font-bold leading-[1.15] text-ink">Allahova lijepa imena</h1>
      <p className="mb-5 mt-2 text-[0.9375rem] text-ink-muted">
        El-Esmāʼul-Ḥusnā: 99 Allahovih lijepih imena s arapskim tekstom, transkripcijom i prijevodom
      </p>
      <NamesPageContent />
    </div>
  );
}
