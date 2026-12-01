import type { Report } from "@exeetqi/core/contract";
import { cn } from "@/lib/utils";
import { short } from "@/lib/format";

/** The chain drawn from the real event list: node shape = anchor state; nothing is drawn that the report does not contain. */
export function ChainSpine({ report }: { report: Report }) {
  const role = (a: string) => report.roster.find((p) => p.address === a)?.role ?? "unlisted";
  return (
    <ol aria-label="Event chain as recorded" className="relative grid gap-4 md:grid-flow-col md:auto-cols-fr">
      {report.events.map((e, i) => {
        const confirmed = e.anchorState === "CONFIRMED";
        const bad = e.anchorState === "FAILED" || e.result === "FAIL" || e.result === "DECLINE";
        return (
          <li key={e.eventHash} className="relative border border-ink bg-sheet p-4 md:mt-6">
            <span aria-hidden className={cn("absolute -top-[22px] left-4 hidden size-4 border-[3px] md:block", confirmed ? "border-ink bg-paper" : "border-dashed border-ochre bg-paper", bad && "border-rust bg-rust")} />
            {i < report.events.length - 1 && <span aria-hidden className="absolute -top-[15px] left-9 right-[-16px] hidden border-t-2 border-ink md:block" />}
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-ink-2">Event {i} · {role(e.actor)}</p>
            <h3 className="font-serif text-xl font-semibold">{e.type}{e.result ? <span className="ml-2 font-mono text-xs font-medium text-ink-2">{e.result}</span> : null}</h3>
            <dl className="mt-2 space-y-1 font-mono text-[12px] text-ink-2">
              <div><dt className="sr-only">Anchor state</dt><dd>{confirmed ? `height ${e.height}` : e.anchorState.toLowerCase()}</dd></div>
              {e.txHash && <div><dt className="sr-only">Transaction</dt><dd className="break-all">tx {short(e.txHash)}</dd></div>}
            </dl>
            <a href={`/evidence/#ev-${i}`} className="mt-1 inline-flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.08em]">Event details<span className="sr-only"> for event {i}</span> →</a>
          </li>
        );
      })}
    </ol>
  );
}
