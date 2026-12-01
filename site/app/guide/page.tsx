import type { Metadata } from "next";
import Link from "next/link";
import { Info } from "lucide-react";
import { REQUIRED_RECOVER_CHECKS, REQUIRED_TEST_CHECKS } from "@exeetqi/core";
import { loadReport } from "@/lib/evidence";
import { PageTitle } from "@/components/page-title";
import { PerspectiveTabs, type Perspective } from "@/components/perspective-tabs";
import { DimStamp } from "@/components/stamp";
import { DIMS } from "@exeetqi/report/vocab";
import { REPO } from "@/lib/site";

export const metadata: Metadata = { title: "Guided tour" };

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="min-w-0 border-t-2 border-ink pt-5"><h2 className="label text-[11px] text-ink-2">{title}</h2><div className="mt-3 min-w-0 space-y-3 text-[17px] leading-snug">{children}</div></section>
);
const Cmd = ({ children }: { children: string }) => <pre tabIndex={0} aria-label="Command (scrollable)" className="mono max-w-full overflow-x-auto border-2 border-ink bg-sheet p-4 text-[13px] leading-relaxed"><code>{children}</code></pre>;
const Live = ({ children, can }: { children: string; can?: boolean }) => (
  <Block title={can ? "You can do this yourself right now" : "Doing it live: command line, not on this site"}>
    {!can && <p className="text-[15px] text-ink-2">Live operations send real testnet transactions and need testnet funds and your own keys. This website never does any of that.</p>}
    <Cmd>{children}</Cmd>
  </Block>
);
const Links = ({ items }: { items: [string, string][] }) => (
  <Block title="Open the real evidence"><ul className="flex flex-wrap gap-x-6">{items.map(([t, h]) => <li key={h}>{h.startsWith("http") ? <a href={h} rel="noopener noreferrer" className="label inline-flex min-h-11 items-center text-[12px]">{t} ↗</a> : <Link href={h} className="label inline-flex min-h-11 items-center text-[12px]">{t}</Link>}</li>)}</ul></Block>
);

export default function Guide() {
  const good = loadReport(), base = loadReport("baseline-report.json");
  const ev = (t: string) => good.events.find((e) => e.type === t)!;
  const rec = ev("RECOVER"), dep = ev("DEPOSIT"), test = ev("TEST"), req = ev("REQUEST"), rel = ev("RELEASE");
  const at = (e: { height: number | null; confirmedAt: string | null }) => `block ${e.height}, ${e.confirmedAt?.replace(".000Z", "Z")}`;
  const items: Perspective[] = [
    { id: "business-owner", label: "Business owner", sub: "I depend on a software supplier", content: (
      <div className="grid min-w-0 gap-8 lg:grid-cols-2">
        <Block title="Your question"><p className="display text-[34px]">If my supplier disappears, can I still run what I depend on?</p></Block>
        <Block title="What the completed demonstration shows">
          <p>The customer asked for release only after the trustee had recorded a PASS ({at(test)}). The trustee then released it by hand ({at(rel)}), re-encrypting the package to the customer's own registered key. The customer restored it and ran the pinned checks ({at(rec)}).</p>
          <p>The recovery event lists these checks, all passed: <code className="mono text-[13px]">{REQUIRED_RECOVER_CHECKS.join(", ")}</code>, plus <code className="mono text-[13px]">original-service-stopped</code>. That last one is the customer's own signed statement that the original service refused connections.</p>
          <p className="text-[15px] text-ink-2">What it does not show: that your own application would restore. This used a small public synthetic fixture on a testnet.</p>
        </Block>
        <Links items={[["The recovery case", "/evidence/#meridian-demo"], ["Recovery receipt", rec.explorerUrl!], ["Request receipt", req.explorerUrl!]]} />
        <Live>{`exeetqi --role C request --case <id> --reason "supplier unavailable"\nexeetqi --role C recover --case <id> --out restored --original-url http://127.0.0.1:18180`}</Live>
      </div>) },
    { id: "software-supplier", label: "Software supplier", sub: "I deposit, customers rely on it", content: (
      <div className="grid min-w-0 gap-8 lg:grid-cols-2">
        <Block title="Your question"><p className="display text-[34px]">How do I show my customers that what I deposited is complete?</p></Block>
        <Block title="What the completed demonstration shows">
          <p>You prepare a canonical bundle, run a local smoke test, and seal the package to the trustee's registered key. The deposit is one anchored event ({at(dep)}); on testnet its transaction fee was 0.017387 QOR, which has no value. The trustee, not you, then tests the exact bytes you deposited.</p>
          <p>Two real deposits were made. One passed. The other was missing a required configuration file: its hashes and signatures were fine, but the trustee validated it against the pinned manifest, found the file missing and rejected it before execution, and that rejection is on the record. Your own smoke test is the place to catch that first.</p>
          <p className="text-[15px] text-ink-2">You already hold the plaintext; the trustee can decrypt the deposit at any time and may keep it. Only the release envelope is encrypted to your customer.</p>
        </Block>
        <Links items={[["Both cases side by side", "/evidence/"], ["Deposit receipt", dep.explorerUrl!], ["Failed validation (case 01)", "/evidence/#baseline-demo"]]} />
        <Live>{`exeetqi --role S prepare --fixture fixtures/meridian\nexeetqi --role S deposit --bundle <file> --case <id> --trustee <qor1...> --yes`}</Live>
      </div>) },
    { id: "trustee", label: "Trustee", sub: "I attest and I release", content: (
      <div className="grid min-w-0 gap-8 lg:grid-cols-2">
        <Block title="Your question"><p className="display text-[34px]">What exactly am I signing, and what am I able to see?</p></Block>
        <Block title="What the completed demonstration shows">
          <p>A PASS names the exact content digest, deposit commitment and test-spec digest of the package you opened ({at(test)}). It must carry all of these checks, each passed: <code className="mono text-[13px]">{REQUIRED_TEST_CHECKS.join(", ")}</code>. A FAIL records the stage that failed; a package that fails an early stage is rejected before anything is run.</p>
          <p>Release is a deliberate manual act: you re-validate the customer's signed request, re-open and re-check the deposit, then encrypt it to the customer's registered key. A DECLINE is final.</p>
          <p className="text-[15px] text-ink-2">You can decrypt the deposit before any release and may retain the plaintext. Exeetqi discloses this; it does not prevent it.</p>
        </Block>
        <Links items={[["Your test receipt", test.explorerUrl!], ["The release receipt", rel.explorerUrl!], ["Limits", "/limits/"]]} />
        <Live>{`exeetqi --role T test --case <id>\nexeetqi --role T --yes release --case <id> --decision approve`}</Live>
      </div>) },
    { id: "auditor", label: "Auditor", sub: "I check without trusting anyone", content: (
      <div className="grid min-w-0 gap-8 lg:grid-cols-2">
        <Block title="Your question"><p className="display text-[34px]">How do I check this without trusting the vendor, the trustee or this site?</p></Block>
        <Block title="What the completed demonstration shows">
          <p>Five dimensions, reported separately, never one badge. For the recovery case today:</p>
          <ul className="space-y-2">{DIMS.map((d) => <li key={d.k} className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 text-[15px]"><span><span className="label mr-2 text-[11px] text-ink-2">D{d.n}</span>{d.name}</span><DimStamp state={good.dimensions[d.k].state} /></li>)}</ul>
          <p className="text-[15px] text-ink-2">The chain anchors authenticated statements and their timing. It does not prove a test was physically executed or that the trustee is organizationally independent. D5 is separate: your machine re-runs the public fixture; it does not repeat the customer's restore.</p>
          <p className="flex items-start gap-2 text-[15px]"><Info aria-hidden className="mt-0.5 size-4 shrink-0" />Case 01 ({base.caseId}) is the contrast: valid maths, verified identity and anchors, D4 {base.dimensions.d4.state}.</p>
        </Block>
        <Links items={[["Standalone proof report", "/evidence/proof.html"], ["report.json", "/evidence/report.json"], ["Download everything", "/downloads/"], ["Source code", REPO]]} />
        <Live can>{`git clone ${REPO}.git && cd exeetqi && npm ci && npm run build\nnode packages/cli/dist/main.js verify evidence/meridian-demo --chain --reproduce`}</Live>
      </div>) },
  ];
  return (
    <>
      <PageTitle folio="02 / 07" lede="Four seats, one real demonstration. Pick the seat closest to yours.">Explore it. No install.</PageTitle>
      <aside role="note" className="on-dark mt-10 flex gap-4 bg-graphite p-5 text-bg sm:p-6">
        <Info aria-hidden className="mt-1 size-5 shrink-0 text-tag" />
        <p className="max-w-4xl text-[16px] leading-snug"><b className="font-medium">You are exploring a completed demonstration on QoreChain testnet.</b> Nothing on this site sends a transaction, protects a package or restores one. Every number and link comes from the published evidence; live protection and recovery are done with the command-line tool, and each seat below shows exactly how.</p>
      </aside>
      <div className="py-12"><PerspectiveTabs items={items} /></div>
    </>
  );
}
