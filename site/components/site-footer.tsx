import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { REPO } from "@/lib/site";

const GROUPS = [
  { h: "Product", items: [["Overview", "/"], ["Guided tour", "/guide/"], ["Lifecycle", "/lifecycle/"], ["Limits", "/limits/"]] },
  { h: "Evidence", items: [["Both cases", "/evidence/"], ["proof.html", "/evidence/proof.html"], ["report.json", "/evidence/report.json"], ["Downloads", "/downloads/"]] },
  { h: "Verify", items: [["Reproduce locally", "/reproduce/"], ["Exit codes", "/reproduce/#exit"]] },
] as const;

export function SiteFooter({ generatedAt }: { generatedAt: string }) {
  return (
    <footer className="on-dark relative mt-24 overflow-hidden bg-graphite text-bg">
      <div className="mx-auto max-w-[1360px] px-4 pb-6 pt-14 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="display text-[40px] sm:text-[52px]">Survive your supplier.</p>
            <p className="mt-4 max-w-md text-[15px] text-bg/80">Post-quantum software-continuity evidence on QoreChain testnet: a vendor deposits, a trustee independently tests, a customer restores, anyone verifies.</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:col-span-7">
            {GROUPS.map((g) => (
              <div key={g.h}><h2 className="label text-[11px] text-bg/60">{g.h}</h2>
                <ul className="mt-3 space-y-0.5">{g.items.map(([t, h]) => <li key={h}>{/\.(html|json)$/.test(h) ? <a href={h} className="inline-flex min-h-11 min-w-11 items-center text-[15px] hover:text-ink">{t}</a> : <Link href={h} className="inline-flex min-h-11 min-w-11 items-center text-[15px] hover:text-ink">{t}</Link>}</li>)}</ul></div>))}
            <div><h2 className="label text-[11px] text-bg/60">Source</h2>
              <ul className="mt-3 space-y-0.5">
                <li><a href={REPO} rel="noopener noreferrer" className="inline-flex min-h-11 min-w-11 items-center gap-1 text-[15px] hover:text-ink">GitHub<ArrowUpRight aria-hidden className="size-3.5" /></a></li>
                <li><a href={`${REPO}/blob/main/LICENSE`} rel="noopener noreferrer" className="inline-flex min-h-11 min-w-11 items-center text-[15px] hover:text-ink">Apache-2.0</a></li>
                <li><a href={`${REPO}/blob/main/THREAT-MODEL.md`} rel="noopener noreferrer" className="inline-flex min-h-11 min-w-11 items-center text-[15px] hover:text-ink">Threat model</a></li></ul></div>
          </nav>
        </div>
        <p aria-hidden className="giant display pointer-events-none select-none whitespace-nowrap pt-10 text-[clamp(88px,23vw,380px)] leading-[0.78]" />
        <div className="flex flex-wrap justify-between gap-x-8 gap-y-2 border-t border-bg/25 pt-5 text-[13px] text-bg/70">
          <p>Testnet only. Public synthetic fixture. Not legal escrow. Report generated <time dateTime={generatedAt}>{generatedAt}</time> by the exeetqi CLI; this site displays it and verifies nothing itself.</p>
          <p className="mono">Apache-2.0</p>
        </div>
      </div>
    </footer>
  );
}
