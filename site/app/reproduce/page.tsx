import type { Metadata } from "next";
import { PageHead } from "@/components/shell";
import { loadReport } from "@/lib/evidence";
export const metadata: Metadata = { title: "Reproduce" };
const Code = ({ children }: { children: string }) => <pre className="overflow-x-auto border border-ink bg-sheet p-4 font-mono text-[13px] leading-relaxed"><code>{children}</code></pre>;
export default function Reproduce() {
  const r = loadReport();
  return (
    <>
      <PageHead folio="04 / 06" title="Verify it yourself, with no keys" lede="Verification needs only the published case folder and the pinned roster. You do not have to trust this website." />
      <ol className="space-y-8">
        <li><h2 className="font-serif text-2xl font-semibold">1. Get the code and the evidence</h2><Code>{`git clone https://github.com/ometere123/exeetqi && cd exeetqi
npm ci && npm run build`}</Code><p className="mt-2 text-sm text-ink-2">Node 22. The published bundle is in <code>evidence/{r.caseId}/</code>; the pinned roster is <code>config/demo-roster.json</code>.</p></li>
        <li><h2 className="font-serif text-2xl font-semibold">2. Verify offline</h2><Code>{`node packages/cli/dist/main.js verify evidence/${r.caseId}`}</Code><p className="mt-2 text-sm text-ink-2">Dimensions 1 and 4 are computed; dimensions 2 and 3 read UNVERIFIED (offline maths is not chain state) and dimension 5 reads NOT RUN. Exit code 0.</p></li>
        <li><h2 className="font-serif text-2xl font-semibold">3. Verify against the chain and reproduce the fixture</h2><Code>{`node packages/cli/dist/main.js verify evidence/${r.caseId} --chain --reproduce
node packages/cli/dist/main.js report evidence/${r.caseId} --chain --reproduce --html --out proof.html`}</Code><p className="mt-2 text-sm text-ink-2">Dimension 2 compares each signing key with the key registered on chain; dimension 3 reads each anchor transaction (code 0, exact memo, expected sender, hybrid verification event); dimension 5 re-runs the public fixture and compares its digest with the anchored one. If the chain is unreachable you get exit code 5 and UNVERIFIED, never a false result.</p></li>
      </ol>
      <section className="mt-12 border-t border-hair pt-8" aria-labelledby="exit"><h2 id="exit" className="font-serif text-2xl font-semibold">Exit codes</h2>
        <table className="mt-4 w-full max-w-2xl border-collapse text-sm"><caption className="sr-only">Exit codes</caption><thead><tr className="border-b-2 border-ink text-left font-mono text-xs uppercase"><th className="py-2 pr-4">Code</th><th>Meaning</th></tr></thead><tbody>
          {[["0", "success"], ["2", "validation error"], ["3", "authorization or policy"], ["4", "cryptographic or integrity failure (any dimension FAIL)"], ["5", "chain unavailable or operation pending"], ["6", "restoration failure"]].map(([c, m]) => (<tr key={c} className="border-b border-hair"><td className="py-2 pr-4 font-mono">{c}</td><td>{m}</td></tr>))}</tbody></table></section>
    </>
  );
}
