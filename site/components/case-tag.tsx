import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DIMS } from "@exeetqi/report/vocab";
import type { Report } from "@exeetqi/core/contract";
import { DimStamp } from "@/components/stamp";

/** An evidence tag built entirely from a real report: nothing on it is typed in by hand except the headline gloss. */
export function CaseTag({ report, folio, gloss, href }: { report: Report; folio: string; gloss: string; href: string }) {
  const failing = report.dimensions.d4.state === "FAIL" || report.dimensions.d1.state === "FAIL";
  return (
    <article aria-labelledby={`tag-${folio}`} className={`relative border-2 border-ink bg-sheet p-5 pt-12 ${failing ? "shadow-[8px_8px_0_var(--color-fail)]" : "shadow-[8px_8px_0_var(--color-ink)]"}`}>
      <span aria-hidden className="hole absolute left-5 top-5" />
      <p className="label absolute right-5 top-5 text-[11px] text-ink-2">Case file {folio}</p>
      <h3 id={`tag-${folio}`} className="display text-[34px] sm:text-[40px]">{gloss}</h3>
      <p className="mono mt-2 text-[12px] text-ink-2">{report.caseId} · {report.chainId} · {report.events.length} anchored events</p>
      <ul className="mt-5 border-t-2 border-ink">
        {DIMS.map((d) => (
          <li key={d.k} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2">
            <span className="text-[15px]"><span className="label mr-2 text-[11px] text-ink-2">D{d.n}</span>{d.name}</span>
            <DimStamp state={report.dimensions[d.k].state} />
          </li>))}
      </ul>
      <Link href={href} className="label mt-4 inline-flex min-h-11 items-center gap-2 text-[12px]">Open this case<ArrowRight aria-hidden className="size-4" /></Link>
    </article>
  );
}
