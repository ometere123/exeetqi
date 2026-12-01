import type { Metadata } from "next";
import Link from "next/link";
import { loadReport } from "@/lib/evidence";
import { short } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { ChainSpine } from "@/components/chain-spine";

export const metadata: Metadata = { title: "Lifecycle" };
const STEPS = [
  ["Prepare", "vendor", "prepare", "Canonical JSON bundle from the pinned Meridian Billing fixture; the vendor runs the local smoke test. A failing smoke test means no deposit."],
  ["Deposit", "vendor", "deposit", "The payload (bundle + random salt) is sealed to the registered trustee with the deposit commitment as authenticated data. A DEPOSIT event is signed and anchored."],
  ["Test", "trustee", "test", "The trustee, not the vendor, opens the envelope, recomputes the digest and commitment, runs the hash-pinned fixture, and anchors PASS or FAIL naming the exact digest, commitment and test specification."],
  ["Request", "customer", "request", "The customer signs a request naming the deposit, the PASS event, a nonce and a reason. Without a PASS there is no request."],
  ["Release", "trustee", "release", "After a manual review, the trustee re-validates the request, re-opens and re-checks the deposit, re-seals it to the customer's current registered key, and anchors RELEASE. A DECLINE is terminal."],
  ["Recover", "customer", "recover", "The customer opens the released envelope, restores the files, runs the pinned checks with the original service stopped, and anchors RECOVER."],
] as const;

export default function Lifecycle() {
  const r = loadReport();
  const ev = (t: string) => r.events.find((e) => e.type === t.toUpperCase());
  return (
    <>
      <PageHead folio="02 / 06" title="From deposit to recovery in six anchored steps" lede="Participants never share a service, only files. Integrity comes from hashes and anchors; confidentiality comes from the envelope." />
      <ol className="space-y-0 border-t-2 border-ink">
        {STEPS.map(([name, who, cmd, text], i) => {
          const e = ev(name === "Prepare" ? "deposit" : name);
          return (
            <li key={name} className="grid gap-x-8 gap-y-2 border-b border-hair py-6 md:grid-cols-[64px_220px_1fr]">
              <span aria-hidden className="font-serif text-4xl font-semibold text-ink-2">{i + 1}</span>
              <div><h2 className="font-serif text-2xl font-semibold">{name}</h2><p className="font-mono text-xs uppercase tracking-[0.1em] text-ink-2">{who} · <code>exeetqi {cmd}</code></p></div>
              <div><p>{text}</p>
                {e && name !== "Prepare" && <p className="mt-2 font-mono text-[13px] text-ink-2">Recorded: {e.type}{e.result ? ` ${e.result}` : ""} · height {e.height} · tx {short(e.txHash!)}</p>}
              </div>
            </li>);
        })}
      </ol>
      <section className="mt-12" aria-labelledby="rec"><h2 id="rec" className="font-serif text-3xl font-semibold">The recorded run</h2><div className="mt-6"><ChainSpine report={r} /></div>
        <p className="mt-4 text-sm text-ink-2">Full details, hashes and checks are on the <Link href="/evidence/">evidence</Link> page.</p></section>
      <section className="mt-12 border-t border-hair pt-8" aria-labelledby="states"><h2 id="states" className="font-serif text-3xl font-semibold">Package states</h2>
        <p className="mt-3 max-w-3xl text-ink-2">DRAFT → DEPOSITED → TESTED_PASS → REQUESTED → RELEASED → RECOVERED_PASS. Branches: a newer deposit SUPERSEDES; a trustee FAIL is TESTED_FAIL; a declined request is DECLINED (terminal); a failed restore is RECOVER_FAIL and may be re-run as a new event. An operation that is signed but not confirmed is PENDING or UNKNOWN and is never shown as success.</p></section>
    </>
  );
}
