import type { Metadata } from "next";
import { loadReport } from "@/lib/evidence";
import { DimensionLedger } from "@/components/dimension-ledger";
import { EventIndex } from "@/components/event-index";
import { HashValue } from "@/components/hash-value";
import { CaseTabs, type CasePanel } from "@/components/case-tabs";
import { PageTitle } from "@/components/page-title";
import { FIXED_LIMITS } from "@exeetqi/report/vocab";
import type { Report } from "@exeetqi/core/contract";

export const metadata: Metadata = { title: "Evidence" };

function Digests({ r }: { r: Report }) {
  const d = new Map<string, string[]>(), c = new Map<string, string[]>();
  r.events.forEach((e, i) => { const t = `${i} ${e.type}`; if (e.contentDigest) d.set(e.contentDigest, [...(d.get(e.contentDigest) ?? []), t]); if (e.depositCommitment) c.set(e.depositCommitment, [...(c.get(e.depositCommitment) ?? []), t]); });
  const row = (title: string, v: string, ix: string[], label: string) => (<li key={title + v} className="border border-ink bg-sheet p-4"><h3 className="label text-[11px]">{title}</h3><div className="mt-2"><HashValue value={v} label={label} /></div><p className="mono mt-2 text-[11px] text-ink-2">Named by events {ix.join(", ")}</p></li>);
  return (<ul className="grid gap-4 md:grid-cols-2">{[...d].map(([v, ix]) => row("Content digest · deterministic", v, ix, "content digest"))}{[...c].map(([v, ix]) => row("Deposit commitment · salted", v, ix, "deposit commitment"))}</ul>);
}

function CaseView({ r, id, verdict, files }: { r: Report; id: string; verdict: string; files: [string, string][] }) {
  return (
    <div className="space-y-16">
      <div className="grid gap-x-6 gap-y-4 md:grid-cols-12">
        <p className="display text-[clamp(32px,4.4vw,64px)] md:col-span-8">{verdict}</p>
        <div className="md:col-span-4"><p className="mono text-[12px] text-ink-2">Generated <time dateTime={r.generatedAt}>{r.generatedAt}</time><br />{r.verifier.version} · {r.verifier.chainChecked ? "chain queried" : "chain not queried"} · {r.verifier.reproduceRun ? "fixture reproduced" : "reproduction not run"}</p>
          <p className="mt-2 flex flex-wrap gap-x-4">{files.map(([t, h]) => <a key={h} href={h} className="label inline-flex min-h-11 items-center text-[11px]">{t}</a>)}</p></div>
      </div>
      <section aria-labelledby={`${id}-dims`}><h2 id={`${id}-dims`} className="display mb-4 text-[40px]">Five dimensions</h2><DimensionLedger report={r} idPrefix={`${id}-dim`} /></section>
      <section className="on-dark bg-graphite p-6 text-bg sm:p-8" aria-labelledby={`${id}-lim`}><h2 id={`${id}-lim`} className="display text-[34px]">Limits, always shown</h2>
        <ul className="mt-4 grid gap-3">{FIXED_LIMITS.map((l) => <li key={l} className="border-l-4 border-tag pl-4 text-[16px]">{l}</li>)}</ul></section>
      <section aria-labelledby={`${id}-ros`}><h2 id={`${id}-ros`} className="display mb-4 text-[40px]">Pinned roster</h2>
        <ul className="grid gap-4 md:grid-cols-3">{r.roster.map((p) => (<li key={p.address} className="border-2 border-ink bg-sheet p-4"><h3 className="label text-[11px]">{p.role}</h3>
          <dl className="mt-3 space-y-3 text-[15px]"><div><dt className="label text-[10px] text-ink-2">Address</dt><dd><HashValue value={p.address} label={`${p.role} address`} /></dd></div><div><dt className="label text-[10px] text-ink-2">ML-DSA-87 key fingerprint</dt><dd className="mono break-all text-[12px]">{p.fingerprint}</dd></div></dl></li>))}</ul></section>
      <section aria-labelledby={`${id}-tl`}><h2 id={`${id}-tl`} className="display mb-4 text-[40px]">Event index · {r.events.length} entries</h2><EventIndex report={r} idPrefix={`${id}-ev`} /></section>
      <section aria-labelledby={`${id}-dg`}><h2 id={`${id}-dg`} className="display mb-2 text-[40px]">Commitment vs digest</h2>
        <p className="mb-4 max-w-3xl text-[15px] text-ink-2"><b className="font-medium">contentDigest</b> = SHA-256(bundle bytes), deterministic. <b className="font-medium">depositCommitment</b> = SHA-256(&quot;exeetqi/deposit/v1\0&quot; ‖ salt ‖ contentDigest ‖ chainId ‖ caseId), salted. Grouped by identical string; grouping is not a verification.</p><Digests r={r} /></section>
    </div>
  );
}

export default function Evidence() {
  const good = loadReport(), base = loadReport("baseline-report.json");
  const panels: CasePanel[] = [
    { id: "meridian-demo", label: "Restored", sub: `${good.caseId} · ${good.events.length} events`, content: <CaseView r={good} id="meridian-demo" verdict="Restored by the customer, original service stopped." files={[["proof.html", "/evidence/proof.html"], ["report.json", "/evidence/report.json"]]} /> },
    { id: "baseline-demo", label: "Incomplete", sub: `${base.caseId} · ${base.events.length} events`, content: <CaseView r={base} id="baseline-demo" verdict="Intact, signed, anchored. A required file is missing: rejected before execution." files={[["proof.html", "/evidence/baseline-proof.html"], ["report.json", "/evidence/baseline-report.json"]]} /> },
  ];
  return (
    <>
      <PageTitle folio="04 / 07" lede="Computed by the exeetqi verifier against the chain at the time shown. This page displays the result; reproduce it to check it.">The evidence.</PageTitle>
      <div className="pb-8 pt-10"><CaseTabs panels={panels} /></div>
    </>
  );
}
