"use client";
import { ChevronDown } from "lucide-react";
import { DIMS } from "@exeetqi/report/vocab";
import type { Report } from "@exeetqi/core/contract";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DimStamp } from "@/components/stamp";
import { ChecksList } from "@/components/checks";
import { cn } from "@/lib/utils";

export function DimensionLedger({ report }: { report: Report }) {
  return (
    <ol className="border-t-2 border-ink">
      {DIMS.map((d) => {
        const v = report.dimensions[d.k];
        const failing = v.state === "FAIL" || v.checks.some((c) => c.state === "fail");
        return (
          <li key={d.k} id={`dim-${d.k}`} className={cn("border-b border-hair py-4", failing && "bg-rust/[0.07] pl-4 shadow-[inset_6px_0_0_var(--color-rust)]")}>
            <Collapsible defaultOpen={failing}>
              <div className="grid gap-x-6 gap-y-2 md:grid-cols-[56px_minmax(0,1.1fr)_200px_minmax(0,1.6fr)]">
                <span aria-hidden className="font-serif text-3xl font-semibold leading-none text-ink-2">{d.n}</span>
                <h3 className="font-semibold">{d.name}<span className="block text-[13px] font-normal text-ink-2">Dimension {d.n}</span></h3>
                <div><DimStamp state={v.state} /></div>
                <p className="text-sm"><b>Shows:</b> {d.proves}<br /><b>Does not show:</b> {d.not}</p>
              </div>
              {v.checks.length > 0 ? (
                <>
                  <CollapsibleTrigger className="group mt-1 flex min-h-11 items-center gap-2 font-mono text-[13px] uppercase tracking-[0.06em] md:ml-[80px]">
                    <ChevronDown aria-hidden className="size-4 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
                    {v.checks.length} check{v.checks.length === 1 ? "" : "s"}{failing ? " — failure detail" : ""}
                  </CollapsibleTrigger>
                  <CollapsibleContent className="md:ml-[80px]"><ChecksList checks={v.checks} /></CollapsibleContent>
                </>
              ) : <p className="mt-2 text-[13px] text-ink-2 md:ml-[80px]">No checks reported for this dimension.</p>}
            </Collapsible>
          </li>
        );
      })}
    </ol>
  );
}
