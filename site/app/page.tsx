import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DIMS } from "@exeetqi/report/vocab";
import { loadReport } from "@/lib/evidence";
import { short } from "@/lib/format";
import { DimStamp } from "@/components/stamp";
import { ChainSpine } from "@/components/chain-spine";
import { Button } from "@/components/ui/button";

export default function Home() {
  const r = loadReport();
  return (
    <>
      <section className="grid gap-10 border-b border-hair pb-12 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-2">Post-quantum software continuity</p>
          <h1 className="mt-3 font-serif text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">Your business should survive the failure of its software supplier. <em className="font-medium text-teal">Prove it today.</em></h1>
          <p className="mt-6 max-w-2xl text-lg text-ink-2">A vendor packs a recovery bundle and encrypts it to a registered trustee. The trustee independently decrypts and tests the exact package and anchors the verdict. If the vendor fails, the customer requests release, the trustee re-seals it, and the customer restores the service. Everything below happened on QoreChain testnet.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="default"><Link href="/evidence/">Inspect the evidence <ArrowRight aria-hidden /></Link></Button>
            <Button asChild><Link href="/reproduce/">Verify it yourself</Link></Button>
          </div>
        </div>
        <aside aria-labelledby="latest" className="self-start border border-ink bg-sheet p-5">
          <h2 id="latest" className="font-mono text-xs uppercase tracking-[0.14em]">Latest evidence run</h2>
          <p className="mt-2 text-sm text-ink-2">Case <b className="text-ink">{r.caseId}</b> on <code>{r.chainId}</code>, {r.events.length} anchored events, head <code>{short(r.head!.eventHash)}</code>. Five dimensions, reported separately:</p>
          <ul className="mt-4 space-y-2">
            {DIMS.map((d) => (<li key={d.k} className="flex flex-wrap items-center justify-between gap-2 border-b border-hair pb-2"><span className="text-sm"><span className="font-mono text-xs text-ink-2">D{d.n}</span> {d.name}</span><DimStamp state={r.dimensions[d.k].state} /></li>))}
          </ul>
          <p className="mt-4 text-[13px] text-ink-2">Produced by <code>exeetqi verify --chain --reproduce</code> on <time dateTime={r.generatedAt}>{r.generatedAt}</time>. No single &ldquo;verified&rdquo; badge exists: valid maths is not chain state, and attestation is not reproduction.</p>
        </aside>
      </section>

      <section className="py-12" aria-labelledby="chain">
        <h2 id="chain" className="font-serif text-3xl font-semibold">The chain of custody, as recorded</h2>
        <p className="mt-2 max-w-3xl text-ink-2">Each event is signed with a hybrid classical and ML-DSA-87 signature, hash-chained to the one before, and anchored by a hybrid-signed transaction whose memo is the full event hash.</p>
        <div className="mt-6"><ChainSpine report={r} /></div>
      </section>

      <section className="grid gap-6 border-t border-hair py-12 md:grid-cols-3" aria-label="What each assurance means">
        {[
          ["Integrity", "The exact package is committed: a deterministic content digest plus a salted deposit commitment bound into the ciphertext."],
          ["Confidentiality", "Only the registered trustee can open it, then only the registered customer. ML-KEM-1024 with X25519, bound to the chain and purpose."],
          ["Readiness", "An independent party restored the deposited package, and the customer restored it again with the original service stopped."],
        ].map(([t, b]) => (<div key={t}><h3 className="font-serif text-2xl font-semibold">{t}</h3><p className="mt-2 text-ink-2">{b}</p></div>))}
      </section>
    </>
  );
}
