import type { Metadata } from "next";
import Link from "next/link";
import { loadReport } from "@/lib/evidence";
import { short } from "@/lib/format";
import { PageTitle } from "@/components/page-title";
import { ChainStrip } from "@/components/chain-strip";

export const metadata: Metadata = { title: "Lifecycle" };
const STEPS = [
  ["Prepare", "vendor", "prepare", "Canonical JSON bundle from the pinned Meridian Billing fixture. The vendor runs the local smoke test; no pass, no deposit."],
  ["Deposit", "vendor", "deposit", "The payload (bundle + random salt) is sealed to the registered trustee with the deposit commitment as authenticated data. A DEPOSIT event is signed and anchored."],
  ["Test", "trustee", "test", "The trustee, not the vendor, opens the envelope, recomputes the digest and commitment, checks every file against the pinned fixture manifest and, only if that matches, runs the hash-pinned fixture. It anchors PASS or FAIL naming the exact digest, commitment and test spec. A package that fails an early stage is rejected before execution."],
  ["Request", "customer", "request", "The customer signs a request naming the deposit, the PASS event, a nonce and a reason. Without a PASS there is no request."],
  ["Release", "trustee", "release", "After a manual review the trustee re-validates the request, re-opens and re-checks the deposit, re-seals it to the customer's current registered key, and anchors RELEASE. A DECLINE is terminal."],
  ["Recover", "customer", "recover", "The customer opens the released envelope, restores the files, runs the pinned checks with the original service stopped, and anchors RECOVER."],
] as const;

export default function Lifecycle() {
  const r = loadReport();
  const ev = (t: string) => r.events.find((e) => e.type === t.toUpperCase());
  return (
    <>
      <PageTitle folio="03 / 07" lede="Participants never share a service, only files. Integrity comes from hashes and anchors; confidentiality comes from the envelope.">Six steps. Six receipts.</PageTitle>
      <ol className="border-b border-line">
        {STEPS.map(([name, who, cmd, text], i) => {
          const e = ev(name === "Prepare" ? "deposit" : name);
          return (
            <li key={name} className="grid gap-x-8 gap-y-2 border-b border-line py-8 last:border-b-0 md:grid-cols-[120px_280px_minmax(0,1fr)]">
              <span aria-hidden className="display text-[88px] text-ink-2">{i + 1}</span>
              <div><h2 className="display text-[40px]">{name}</h2><p className="label mt-1 text-[11px] text-ink-2">{who} · <code>exeetqi {cmd}</code></p></div>
              <div><p className="max-w-2xl text-[18px] leading-snug">{text}</p>
                {e && name !== "Prepare" && <p className="mono mt-3 text-[12px] text-ink-2">Recorded: {e.type}{e.result ? ` ${e.result}` : ""} · block {e.height} · tx {short(e.txHash!)}</p>}</div>
            </li>);
        })}
      </ol>
      <section className="py-14" aria-labelledby="rec"><h2 id="rec" className="display text-[clamp(40px,6vw,88px)]">The recorded run.</h2><div className="mt-8"><ChainStrip report={r} /></div>
        <p className="mt-6 text-[15px] text-ink-2">Hashes and checks are on the <Link href="/evidence/">evidence</Link> page.</p></section>
      <section className="border-t-2 border-ink py-14" aria-labelledby="states"><h2 id="states" className="display text-[clamp(32px,4.5vw,64px)]">Package states.</h2>
        <p className="mono mt-5 max-w-4xl text-[13px] leading-relaxed">DRAFT → DEPOSITED → TESTED_PASS → REQUESTED → RELEASED → RECOVERED_PASS</p>
        <p className="mt-4 max-w-3xl text-[16px] text-ink-2">Branches: a newer deposit SUPERSEDES; a trustee FAIL is TESTED_FAIL; a declined request is DECLINED (terminal); a failed restore is RECOVER_FAIL and may be re-run as a new event. An operation that is signed but not confirmed is PENDING or UNKNOWN and is never shown as success.</p></section>
    </>
  );
}
