import type { Metadata } from "next";
import { FIXED_LIMITS } from "@exeetqi/report/vocab";
import { PageHead } from "@/components/shell";
import { loadReport } from "@/lib/evidence";
export const metadata: Metadata = { title: "Limits" };
const NOT = ["Not legal escrow and not a DORA compliance product.", "Not automatic or threshold release: a trustee holding the key can decrypt early.", "Not a sandbox for arbitrary code: only the hash-pinned Meridian Billing fixture runs.", "Not a backup service. A synthetic restore does not prove production recoverability.", "No browser-side verification: results come from the CLI and must be reproduced locally."];
export default function Limits() {
  const r = loadReport();
  return (
    <>
      <PageHead folio="06 / 06" title="What this does not prove" lede="Stated in every report, on every page, so nobody has to find them." />
      <ul className="grid gap-4">{FIXED_LIMITS.map((l) => (<li key={l} className="border-l-4 border-ink bg-sheet p-4 text-lg">{l}</li>))}</ul>
      <section className="mt-10" aria-labelledby="not"><h2 id="not" className="font-serif text-2xl font-semibold">Exeetqi is not</h2><ul className="mt-3 list-disc space-y-1 pl-6 text-ink-2">{NOT.map((n) => <li key={n}>{n}</li>)}</ul></section>
      <section className="mt-10" aria-labelledby="data"><h2 id="data" className="font-serif text-2xl font-semibold">Data lifecycle</h2><p className="mt-2 max-w-3xl text-ink-2">Keys and plaintext live only on participant machines. The exchange folder and this site hold ciphertext, events and results. Local files can be deleted, but published ciphertext and chain anchors cannot be erased, and removing a registered KEM key does not unseal data already sealed to it.</p></section>
      {r.limits.length > 0 && <section className="mt-10" aria-labelledby="rl"><h2 id="rl" className="font-serif text-2xl font-semibold">Reported by the verifier for this case</h2><ul className="mt-3 list-disc space-y-1 pl-6 text-ink-2">{r.limits.map((l) => <li key={l} className="break-words">{l}</li>)}</ul></section>}
    </>
  );
}
