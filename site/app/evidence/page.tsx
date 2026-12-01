import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { loadReport } from "@/lib/evidence";
import { PageHead } from "@/components/shell";
import { DimensionLedger } from "@/components/dimension-ledger";
import { HashValue } from "@/components/hash-value";
import { Stamp, DimStamp } from "@/components/stamp";
import { DIMS, FIXED_LIMITS } from "@exeetqi/report/vocab";

export const metadata: Metadata = { title: "Evidence" };

export default function Evidence() {
  const r = loadReport(), b = loadReport("baseline-report.json");
  const role = (a: string) => r.roster.find((p) => p.address === a)?.role ?? "not in roster";
  const digests = new Map<string, string[]>(), commits = new Map<string, string[]>();
  r.events.forEach((e, i) => { const t = `${i} ${e.type}`; if (e.contentDigest) digests.set(e.contentDigest, [...(digests.get(e.contentDigest) ?? []), t]); if (e.depositCommitment) commits.set(e.depositCommitment, [...(commits.get(e.depositCommitment) ?? []), t]); });
  return (
    <>
      <PageHead folio="03 / 06" title={`Case ${r.caseId}: the evidence`} lede="Computed by the exeetqi verifier against the chain at the time shown. This page displays the result; reproduce it locally to check it." />
      <p className="mb-6 font-mono text-[13px] text-ink-2">Generated <time dateTime={r.generatedAt}>{r.generatedAt}</time> · verifier {r.verifier.version} · {r.verifier.chainChecked ? "chain queried" : "chain not queried"} · {r.verifier.reproduceRun ? "fixture reproduced" : "reproduction not run"} · <a href="/evidence/proof.html">standalone proof.html</a> · <a href="/evidence/report.json">report.json</a></p>

      <section aria-labelledby="dims"><h2 id="dims" className="mb-4 font-serif text-3xl font-semibold">Five verification dimensions</h2><DimensionLedger report={r} /></section>

      <section className="mt-12 bg-ink p-6 text-paper" aria-labelledby="lim"><h2 id="lim" className="font-serif text-2xl font-semibold">Limits, always shown</h2>
        <ul className="mt-4 grid gap-3">{FIXED_LIMITS.map((l) => <li key={l} className="relative pl-6 before:absolute before:left-0 before:font-serif before:text-lg before:text-[#E7C46A] before:content-['§']">{l}</li>)}</ul></section>

      <section className="mt-12" aria-labelledby="ros"><h2 id="ros" className="mb-4 font-serif text-3xl font-semibold">Pinned roster</h2>
        <ul className="grid gap-4 md:grid-cols-3">{r.roster.map((p) => (<li key={p.address} className="border border-ink bg-sheet p-4"><h3 className="font-mono text-xs font-medium uppercase tracking-[0.14em]">{p.role}</h3>
          <dl className="mt-3 space-y-3 text-sm"><div><dt className="font-mono text-[11px] uppercase text-ink-2">Address</dt><dd><HashValue value={p.address} label={`${p.role} address`} /></dd></div><div><dt className="font-mono text-[11px] uppercase text-ink-2">ML-DSA-87 key fingerprint</dt><dd className="break-all font-mono text-sm">{p.fingerprint}</dd></div></dl></li>))}</ul></section>

      <section className="mt-12" aria-labelledby="tl"><h2 id="tl" className="mb-4 font-serif text-3xl font-semibold">Event timeline</h2>
        <ol className="space-y-4 border-l-2 border-ink pl-6">{r.events.map((e, i) => (
          <li key={e.eventHash} id={`ev-${i}`} className="relative border border-ink bg-sheet p-4 before:absolute before:-left-[34px] before:top-6 before:size-4 before:border-[3px] before:border-ink before:bg-paper">
            <header className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="font-serif text-xl font-semibold">{e.type} <small className="ml-2 font-mono text-xs font-medium tracking-[0.1em] text-ink-2">EVENT {i}</small></h3>
              <div className="flex flex-wrap gap-2">{e.result && <Stamp tone={e.result === "FAIL" || e.result === "DECLINE" ? "fail" : "calc"}>{e.result} (recorded)</Stamp>}
                {e.anchorState === "CONFIRMED" ? <Stamp tone={r.dimensions.d3.state === "VERIFIED" ? "solid" : "calc"}>{r.dimensions.d3.state === "VERIFIED" ? "Anchored · verified on chain" : "Anchor recorded"}</Stamp> : <Stamp tone="unv">Pending · {e.anchorState.toLowerCase()}</Stamp>}</div></header>
            <dl className="grid gap-x-8 gap-y-3 text-sm md:grid-cols-2">
              <div><dt className="font-mono text-[11px] uppercase text-ink-2">Actor</dt><dd><code>{e.actor.slice(0, 10)}…{e.actor.slice(-6)}</code> · {role(e.actor)}</dd></div>
              <div><dt className="font-mono text-[11px] uppercase text-ink-2">Height · block time</dt><dd>{e.height ?? "none"} · {e.confirmedAt ? <time dateTime={e.confirmedAt}>{e.confirmedAt}</time> : "not confirmed"}</dd></div>
              <div><dt className="font-mono text-[11px] uppercase text-ink-2">Event hash</dt><dd><HashValue value={e.eventHash} label={`event ${i} hash`} /></dd></div>
              <div><dt className="font-mono text-[11px] uppercase text-ink-2">Previous hash</dt><dd>{e.prevEventHash ? <HashValue value={e.prevEventHash} label={`event ${i} previous hash`} /> : "none — first event"}</dd></div>
              <div><dt className="font-mono text-[11px] uppercase text-ink-2">Transaction hash</dt><dd>{e.txHash ? <HashValue value={e.txHash} label={`event ${i} transaction hash`} /> : "none"}</dd></div>
              <div><dt className="font-mono text-[11px] uppercase text-ink-2">Explorer</dt><dd>{e.explorerUrl ? <a className="inline-flex min-h-11 items-center gap-1 font-mono text-[13px]" href={e.explorerUrl} rel="noopener noreferrer">Open transaction <ExternalLink aria-hidden className="size-3.5" /></a> : "none"}</dd></div>
            </dl></li>))}</ol></section>

      <section className="mt-12" aria-labelledby="dig"><h2 id="dig" className="mb-2 font-serif text-3xl font-semibold">Deposit commitment vs content digest</h2>
        <p className="mb-4 max-w-3xl text-sm text-ink-2"><b>contentDigest</b> = SHA-256(bundle bytes), deterministic. <b>depositCommitment</b> = SHA-256(&quot;exeetqi/deposit/v1\0&quot; ‖ salt ‖ contentDigest ‖ chainId ‖ caseId), salted and different per deposit. Grouped by identical recorded string; this grouping is not a verification.</p>
        <ul className="grid gap-4 md:grid-cols-2">{[...digests].map(([v, ix]) => (<li key={v} className="border border-ink bg-sheet p-4"><h3 className="font-mono text-xs uppercase tracking-[0.12em]">Content digest · deterministic</h3><div className="mt-2"><HashValue value={v} label="content digest" /></div><p className="mt-2 text-[13px] text-ink-2">Named by events {ix.join(", ")}</p></li>))}
          {[...commits].map(([v, ix]) => (<li key={v} className="border border-ink bg-sheet p-4"><h3 className="font-mono text-xs uppercase tracking-[0.12em]">Deposit commitment · salted</h3><div className="mt-2"><HashValue value={v} label="deposit commitment" /></div><p className="mt-2 text-[13px] text-ink-2">Named by events {ix.join(", ")}</p></li>))}</ul></section>

      <section className="mt-12 border-t border-hair pt-10" aria-labelledby="base"><h2 id="base" className="font-serif text-3xl font-semibold">Baseline: an intact archive that cannot run</h2>
        <p className="mt-2 max-w-3xl text-ink-2">A second, real run on the same chain: the vendor deposits a bundle missing its configuration file. Its hashes and signatures are perfectly intact, so a plain integrity check passes. The trustee test fails, and Exeetqi records it.</p>
        <ul className="mt-5 grid gap-3 md:grid-cols-5">{DIMS.map((d) => (<li key={d.k} className="border border-ink bg-sheet p-3"><p className="font-mono text-[11px] uppercase text-ink-2">D{d.n} {d.name}</p><div className="mt-2"><DimStamp state={b.dimensions[d.k].state} /></div></li>))}</ul>
        <p className="mt-3 text-sm text-ink-2">Case <b>{b.caseId}</b>, {b.events.length} events. Files: <a href="/evidence/baseline-proof.html">baseline proof.html</a>, <a href="/evidence/baseline-report.json">baseline report.json</a>.</p></section>
    </>
  );
}
