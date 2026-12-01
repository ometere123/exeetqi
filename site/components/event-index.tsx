import { ExternalLink } from "lucide-react";
import type { Report } from "@exeetqi/core/contract";
import { HashValue } from "@/components/hash-value";
import { Stamp } from "@/components/stamp";

export function EventIndex({ report: r, idPrefix = "ev" }: { report: Report; idPrefix?: string }) {
  const role = (a: string) => r.roster.find((p) => p.address === a)?.role ?? "not in roster";
  const verified = r.dimensions.d3.state === "VERIFIED";
  return (
    <ol className="border-t-2 border-ink">
      {r.events.map((e, i) => (
        <li key={e.eventHash} id={`${idPrefix}-${i}`} className="grid gap-x-8 gap-y-3 border-b border-line py-6 md:grid-cols-[88px_minmax(0,1fr)]">
          <span aria-hidden className="display text-[56px] text-ink-2">{String(i).padStart(2, "0")}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="display text-[34px]">{e.type}<span className="label ml-3 align-middle text-[11px] text-ink-2">{role(e.actor)}</span></h3>
              <div className="flex flex-wrap gap-2">
                {e.result && <Stamp tone={e.result === "FAIL" || e.result === "DECLINE" ? "fail" : "calc"}>{e.result} (recorded)</Stamp>}
                {e.anchorState === "CONFIRMED" ? <Stamp tone={verified ? "solid" : "calc"}>{verified ? "Anchored · verified on chain" : "Anchor recorded"}</Stamp> : <Stamp tone="unv">Pending · {e.anchorState.toLowerCase()}</Stamp>}
              </div>
            </div>
            <dl className="mt-4 grid gap-x-8 gap-y-4 text-[15px] md:grid-cols-2">
              <div><dt className="label text-[10px] text-ink-2">Actor</dt><dd><code className="mono text-[13px]">{e.actor.slice(0, 12)}…{e.actor.slice(-6)}</code></dd></div>
              <div><dt className="label text-[10px] text-ink-2">Block · time</dt><dd className="mono text-[13px]">{e.height ?? "none"} · {e.confirmedAt ? <time dateTime={e.confirmedAt}>{e.confirmedAt}</time> : "not confirmed"}</dd></div>
              <div><dt className="label text-[10px] text-ink-2">Event hash</dt><dd><HashValue value={e.eventHash} label={`event ${i} hash`} /></dd></div>
              <div><dt className="label text-[10px] text-ink-2">Previous hash</dt><dd>{e.prevEventHash ? <HashValue value={e.prevEventHash} label={`event ${i} previous hash`} /> : <span className="mono text-[13px]">none · first event</span>}</dd></div>
              <div><dt className="label text-[10px] text-ink-2">Transaction hash</dt><dd>{e.txHash ? <HashValue value={e.txHash} label={`event ${i} transaction hash`} /> : <span className="mono text-[13px]">none</span>}</dd></div>
              <div><dt className="label text-[10px] text-ink-2">Explorer</dt><dd>{e.explorerUrl ? <a className="label inline-flex min-h-11 items-center gap-1.5 text-[11px]" href={e.explorerUrl} rel="noopener noreferrer">Open transaction<ExternalLink aria-hidden className="size-3.5" /></a> : "none"}</dd></div>
            </dl>
          </div>
        </li>))}
    </ol>
  );
}
