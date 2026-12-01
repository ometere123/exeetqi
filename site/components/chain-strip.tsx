import type { Report } from "@exeetqi/core/contract";
import { short } from "@/lib/format";
import { Reveal } from "@/components/reveal";

/** The anchored events as a ruled index. Built only from the report: node = anchor state, nothing is invented. */
export function ChainStrip({ report, caseId = "meridian-demo" }: { report: Report; caseId?: string }) {
  const role = (a: string) => report.roster.find((p) => p.address === a)?.role ?? "unlisted";
  return (
    <Reveal as="ol" className="grid border-t-2 border-ink md:grid-flow-col md:auto-cols-fr md:border-t-0">
      {report.events.map((e, i) => {
        const ok = e.anchorState === "CONFIRMED"; const bad = e.result === "FAIL" || e.result === "DECLINE" || e.anchorState === "FAILED";
        return (
          <li key={e.eventHash} className="relative border-b border-line py-4 md:border-b-0 md:pr-4 md:pt-10">
            <span aria-hidden className="draw-line absolute left-0 right-0 top-[18px] hidden h-0.5 bg-ink md:block" style={{ transitionDelay: `${i * 90}ms` }} />
            <span aria-hidden className={`absolute left-0 top-3 hidden size-3.5 border-2 md:block ${bad ? "border-fail bg-fail" : ok ? "border-ink bg-ink" : "border-dashed border-ink bg-bg"}`} />
            <p className="label text-[11px] text-ink-2">{String(i).padStart(2, "0")} · {role(e.actor)}</p>
            <p className="display text-[30px]">{e.type}</p>
            <p className="label mt-0.5 text-[11px]">{e.result ?? "recorded"}</p>
            <p className="mono mt-2 text-[11px] text-ink-2">{ok ? `block ${e.height}` : e.anchorState.toLowerCase()}</p>
            {e.txHash && <p className="mono break-all text-[11px] text-ink-2">tx {short(e.txHash)}</p>}
            <a href={`/evidence/#${caseId}-ev-${i}`} className="label mt-1 inline-flex min-h-11 items-center text-[11px]">Receipt<span className="sr-only"> for event {i}</span> →</a>
          </li>);
      })}
    </Reveal>
  );
}
