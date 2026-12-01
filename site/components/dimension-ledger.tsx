"use client";
import { ChevronDown } from "lucide-react";
import { DIMS } from "@exeetqi/report/vocab";
import type { Report } from "@exeetqi/core/contract";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DimStamp } from "@/components/stamp";
import { ChecksList } from "@/components/checks";
import { cn } from "@/lib/utils";

export function DimensionLedger({ report, idPrefix = "dim" }: { report: Report; idPrefix?: string }) {
  return (
    <ol className="border-t-2 border-ink">
      {DIMS.map((d) => {
        const v = report.dimensions[d.k];
        const failing = v.state === "FAIL" || v.checks.some((c) => c.state === "fail");
        return (
          <li key={d.k} id={`${idPrefix}-${d.k}`} className={cn("border-b border-line py-5", failing && "border-l-[6px] border-l-fail bg-fail/[0.06] pl-4")}>
            <Collapsible defaultOpen={failing}>
              <div className="grid items-start gap-x-6 gap-y-3 md:grid-cols-[88px_minmax(0,1fr)_220px_minmax(0,1.5fr)]">
                <span aria-hidden className="display text-[56px] text-ink-2">{d.n}</span>
                <h3 className="text-[19px] font-medium leading-tight">{d.name}<span className="label mt-1 block text-[11px] text-ink-2">Dimension {d.n}</span></h3>
                <div><DimStamp state={v.state} /></div>
                <p className="text-[15px]"><b className="font-medium">Shows:</b> {d.proves}<br /><b className="font-medium">Does not show:</b> {d.not}</p>
              </div>
              {v.checks.length > 0 ? (
                <>
                  <CollapsibleTrigger className="group label mt-2 flex min-h-11 items-center gap-2 text-[11px] md:ml-[112px]">
                    <ChevronDown aria-hidden className="size-4 transition-transform duration-150 group-data-[state=open]:rotate-180" />
                    {v.checks.length} check{v.checks.length === 1 ? "" : "s"}{failing ? " · failure detail" : ""}
                  </CollapsibleTrigger>
                  <CollapsibleContent className="md:ml-[112px]"><ChecksList checks={v.checks} /></CollapsibleContent>
                </>
              ) : <p className="mt-2 text-sm text-ink-2 md:ml-[112px]">No checks reported for this dimension.</p>}
            </Collapsible>
          </li>
        );
      })}
    </ol>
  );
}
