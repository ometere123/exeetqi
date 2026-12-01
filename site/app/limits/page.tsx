import type { Metadata } from "next";
import { FIXED_LIMITS } from "@exeetqi/report/vocab";
import { PageTitle } from "@/components/page-title";
import { loadReport } from "@/lib/evidence";
export const metadata: Metadata = { title: "Limits" };
const NOT = ["Not legal escrow and not a DORA compliance product.", "Not automatic or threshold release: a trustee holding the key can decrypt early.", "Not a sandbox for arbitrary code: only the hash-pinned Meridian Billing fixture runs.", "Not a backup service. A synthetic restore does not prove production recoverability.", "No browser-side verification: results come from the CLI and must be reproduced locally.", "Not proof by the blockchain that a test was physically executed or that the trustee is organizationally independent."];
const BUILT = ["Canonical bundle, deterministic digest, salted commitment", "ML-KEM-1024 + X25519 sealing to registered recipients", "Independent trustee test of the exact deposit", "Signed, hash-chained events anchored by hybrid-signed transactions", "Journal and crash recovery; manual release; customer restore", "Five-dimension verifier; offline proof.html; this site"];
const PROPOSED = ["Scheduled deposits and re-tests (a freshness window)", "Isolated cloud verification and recovery adapters per stack", "Multi-trustee or threshold release", "Procurement integrations; a public evidence-format standard", "Mainnet once the registries ship there"];
export default function Limits() {
  const r = loadReport();
  return (
    <>
      <PageTitle folio="07 / 07" lede="Stated in every report and on every page, so nobody has to go looking.">What this does not prove.</PageTitle>
      <ol className="border-b border-line py-10">{FIXED_LIMITS.map((l, i) => (<li key={l} className="grid gap-x-6 border-t border-line py-5 first:border-t-2 first:border-ink md:grid-cols-[88px_minmax(0,1fr)]"><span aria-hidden className="display text-[44px] text-ink-2">{String(i + 1).padStart(2, "0")}</span><p className="max-w-3xl text-[20px] leading-snug">{l}</p></li>))}</ol>
      <section className="grid gap-12 py-14 md:grid-cols-2" aria-label="Scope">
        <div><h2 className="display text-[36px]">Built in this hackathon</h2><ul className="mt-4 border-t-2 border-ink">{BUILT.map((x) => <li key={x} className="border-b border-line py-2.5 text-[16px]">{x}</li>)}</ul></div>
        <div><h2 className="display text-[36px]">Proposed, not built</h2><ul className="mt-4 border-t-2 border-ink">{PROPOSED.map((x) => <li key={x} className="border-b border-line py-2.5 text-[16px] text-ink-2">{x}</li>)}</ul></div>
      </section>
      <section className="border-t-2 border-ink py-12" aria-labelledby="not"><h2 id="not" className="display text-[36px]">Exeetqi is not</h2><ul className="mt-4 max-w-3xl border-t border-line">{NOT.map((n) => <li key={n} className="border-b border-line py-2.5 text-[16px]">{n}</li>)}</ul></section>
      <section className="py-4" aria-labelledby="data"><h2 id="data" className="display text-[36px]">Data lifecycle</h2><p className="mt-3 max-w-3xl text-[17px] text-ink-2">Keys and plaintext live only on participant machines. The exchange folder and this site hold ciphertext, events and results. Local files can be deleted, but published ciphertext and chain anchors cannot be erased, and removing a registered KEM key does not unseal data already sealed to it.</p></section>
      {r.limits.length > 0 && <section className="py-10" aria-labelledby="rl"><h2 id="rl" className="display text-[28px]">Reported by the verifier for this case</h2><ul className="mt-3 list-disc space-y-1 pl-6 text-ink-2">{r.limits.map((l) => <li key={l} className="break-words">{l}</li>)}</ul></section>}
    </>
  );
}
