import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { loadReport } from "@/lib/evidence";
import { CaseTag } from "@/components/case-tag";
import { ChainStrip } from "@/components/chain-strip";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/reveal";
import { REPO } from "@/lib/site";

const PATH = [
  ["Take the guided tour", "/guide/", "Four seats: business owner, supplier, trustee, auditor. No install; it only explores the completed demonstration."],
  ["Inspect the two cases", "/evidence/", "A failing baseline and a full recovery, both real, both anchored on chain."],
  ["Verify with no keys", "/reproduce/", "Three commands. Dimensions 2 and 3 are checked against the chain, dimension 5 re-runs the fixture."],
  ["Download the proof bundle", "/downloads/", "Ciphertext, signed events, cards, reports; SHA-256 of every file."],
  ["Read what it does not prove", "/limits/", "The trustee can decrypt early. Metadata is public. Testnet, synthetic fixture."],
] as const;

export default function Home() {
  const good = loadReport(), base = loadReport("baseline-report.json");
  return (
    <>
      <section className="grid gap-x-6 gap-y-8 pb-16 pt-10 md:grid-cols-12 md:pt-16">
        <p className="label text-[11px] text-ink-2 md:col-span-9">Post-quantum software continuity · QoreChain testnet</p>
        <p aria-hidden className="display hidden text-right text-[56px] text-ink-2 md:col-span-3 md:block">00</p>
        <h1 className="display text-[clamp(64px,12.5vw,196px)] md:col-span-12">Survive your supplier.</h1>
        <div className="grid gap-8 md:col-span-12 md:grid-cols-12">
          <p className="max-w-xl text-[21px] leading-snug md:col-span-6">If a software vendor fails, can its customers still run the product? Exeetqi lets a trustee independently open the deposit, test it against a pinned specification and sign the verdict, then lets the customer restore it. Every step is a signed statement, anchored on-chain with its timing.</p>
          <div className="flex flex-wrap items-start gap-3 md:col-span-6 md:col-start-8">
            <Button asChild variant="solid"><Link href="/reproduce/">Verify it yourself<ArrowRight aria-hidden /></Link></Button>
            <Button asChild variant="quiet"><a href={REPO} rel="noopener noreferrer">Read the source<ArrowUpRight aria-hidden /></a></Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="cases" className="border-t-2 border-ink py-14">
        <div className="mb-10 grid gap-x-6 gap-y-3 md:grid-cols-12"><h2 id="cases" className="display text-[clamp(40px,6vw,88px)] md:col-span-8">Two real case files.</h2>
          <p className="max-w-md text-[17px] text-ink-2 md:col-span-4 md:self-end">Same chain, same verifier. One archive is intact but incomplete: the trustee rejects it before execution. One is restored by the customer with the original service stopped.</p></div>
        <Reveal className="grid gap-10 lg:grid-cols-2">
          <CaseTag report={base} folio="01" gloss="Intact. Incomplete." href="/evidence/#baseline-demo" />
          <CaseTag report={good} folio="02" gloss="Restored. Original stopped." href="/evidence/#meridian-demo" />
        </Reveal>
        <p className="mt-8 max-w-3xl text-[15px] text-ink-2">Case 01 has valid hashes, valid signatures and verified anchors, so a plain integrity check passes it. Its bundle is missing a required configuration file. The trustee opened and validated the package against the pinned fixture manifest, found the file missing and rejected it before execution; the application was never launched, and the signed record shows the failed pinned-fixture check. That difference between intact and complete is what Exeetqi records.</p>
      </section>

      <section aria-labelledby="chain" className="border-t-2 border-ink py-14">
        <h2 id="chain" className="display text-[clamp(40px,6vw,88px)]">Chain of custody.</h2>
        <p className="mb-8 mt-3 max-w-2xl text-[17px] text-ink-2">The recovery case, event by event. Each is signed with a hybrid classical + ML-DSA-87 signature, linked to the one before, and anchored by a hybrid-signed transaction whose memo is the full event hash.</p>
        <ChainStrip report={good} />
      </section>

      <section aria-labelledby="path" className="border-t-2 border-ink py-14">
        <h2 id="path" className="display text-[clamp(40px,6vw,88px)]">Judge path.</h2>
        <ol className="mt-8 border-t border-line">
          {PATH.map(([t, h, d], i) => (
            <li key={h} className="border-b border-line">
              <Link href={h} className="grid min-h-[88px] items-baseline gap-x-6 gap-y-1 py-4 no-underline hover:bg-tag md:grid-cols-[88px_minmax(0,0.9fr)_minmax(0,1.2fr)_32px]">
                <span className="display text-[44px] text-ink-2">{String(i + 1).padStart(2, "0")}</span>
                <span className="display text-[30px]">{t}</span>
                <span className="text-[15px] text-ink-2">{d}</span>
                <ArrowRight aria-hidden className="hidden size-5 md:block" />
              </Link>
            </li>))}
          <li className="border-b border-line">
            <a href={REPO} rel="noopener noreferrer" className="grid min-h-[88px] items-baseline gap-x-6 gap-y-1 py-4 no-underline hover:bg-tag md:grid-cols-[88px_minmax(0,0.9fr)_minmax(0,1.2fr)_32px]">
              <span className="display text-[44px] text-ink-2">06</span><span className="display text-[30px]">Read the source</span>
              <span className="text-[15px] text-ink-2">TypeScript core, CLI and tests; Apache-2.0; threat model and architecture.</span><ArrowUpRight aria-hidden className="hidden size-5 md:block" />
            </a></li>
        </ol>
      </section>

      <section aria-label="Three assurances" className="border-t-2 border-ink py-14">
        <dl className="grid border-t border-line md:grid-cols-3 md:border-t-0">
          {[["Integrity", "The exact package is committed: a deterministic content digest plus a salted deposit commitment bound into the ciphertext."], ["Confidentiality", "Only the registered trustee can open it, then only the registered customer. ML-KEM-1024 with X25519, bound to the chain and the purpose."], ["Readiness", "An independent party restored the deposited package; the customer restored it again with the original service stopped."]].map(([t, b], i) => (
            <div key={t} className={`border-b border-line py-6 md:border-b-0 md:py-0 ${i ? "md:border-l md:border-line md:pl-6" : ""} md:pr-6`}><dt className="display text-[34px]">{t}</dt><dd className="mt-2 text-[16px] text-ink-2">{b}</dd></div>))}
        </dl>
      </section>
    </>
  );
}
