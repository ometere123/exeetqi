import Link from "next/link";
import { Nav } from "@/components/nav";
import { FIXED_LIMITS } from "@exeetqi/report/vocab";

export function Shell({ children, generatedAt }: { children: React.ReactNode; generatedAt: string }) {
  return (
    <>
      <a href="#main" className="absolute -top-20 left-4 z-20 bg-ink px-4 py-3 text-paper focus:top-2">Skip to content</a>
      <header className="border-b-2 border-ink">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-8 gap-y-2 px-4 pt-6 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center font-serif text-3xl font-semibold leading-none text-ink no-underline">Exeetqi<span className="ml-3 hidden font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-2 sm:inline">Register of evidence</span></Link>
          <Nav />
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>
      <footer className="border-t border-hair">
        <div className="mx-auto max-w-6xl space-y-3 px-4 py-8 text-[13px] text-ink-2 sm:px-6">
          <p className="max-w-3xl"><b className="text-ink">Limits, always:</b> {FIXED_LIMITS[0]} {FIXED_LIMITS[1]} <Link href="/limits/">All limits</Link>.</p>
          <p>Every result on this site was produced by the exeetqi CLI against QoreChain testnet <code>qorechain-diana</code> (report generated <time dateTime={generatedAt}>{generatedAt}</time>). The site only displays it; it verifies nothing itself. Apache-2.0.</p>
        </div>
      </footer>
    </>
  );
}
export function PageHead({ folio, title, lede }: { folio: string; title: string; lede?: string }) {
  return (
    <div className="mb-8 border-b border-hair pb-6">
      <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-2">Folio {folio}</p>
      <h1 className="mt-2 max-w-4xl font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">{title}</h1>
      {lede && <p className="mt-4 max-w-3xl text-lg text-ink-2">{lede}</p>}
    </div>
  );
}
