import type { Metadata } from "next";
import { PageTitle } from "@/components/page-title";
import { loadReport } from "@/lib/evidence";
import { REPO } from "@/lib/site";
export const metadata: Metadata = { title: "Reproduce" };
const Code = ({ children }: { children: string }) => <pre tabIndex={0} aria-label="Command (scrollable)" className="mono overflow-x-auto border-2 border-ink bg-sheet p-4 text-[13px] leading-relaxed"><code>{children}</code></pre>;
export default function Reproduce() {
  const r = loadReport();
  return (
    <>
      <PageTitle folio="05 / 07" lede="Verification needs only the published case folder and the pinned roster. You do not have to trust this website, and you never need the participant wallets.">Verify it yourself.</PageTitle>
      <ol className="py-12">
        {[
          ["Get the code and the evidence", `git clone ${REPO}.git && cd exeetqi\nnpm ci && npm run build`, "Node 22. The published bundle is in evidence/" + r.caseId + "/; the pinned roster is config/demo-roster.json."],
          ["Verify offline", `node packages/cli/dist/main.js verify evidence/${r.caseId}`, "Dimensions 1 and 4 are computed; 2 and 3 read UNVERIFIED (offline maths is not chain state); 5 reads NOT RUN. Exit 0."],
          ["Verify against the chain and reproduce the fixture", `node packages/cli/dist/main.js verify evidence/${r.caseId} --chain --reproduce\nnode packages/cli/dist/main.js report evidence/${r.caseId} --chain --reproduce --html --out proof.html`, "Dimension 2 compares each signing key with the registered key; 3 reads each anchor (code 0, exact memo, expected sender, hybrid verification event); 5 re-runs the public fixture and compares its digest with the anchored one. Chain unreachable: exit 5 and UNVERIFIED, never a false result."],
        ].map(([t, code, note], i) => (
          <li key={t} className="grid gap-x-8 gap-y-3 border-b border-line py-8 first:pt-0 md:grid-cols-[120px_minmax(0,1fr)]">
            <span aria-hidden className="display text-[88px] text-ink-2">{i + 1}</span>
            <div className="min-w-0"><h2 className="display text-[36px]">{t}</h2><div className="mt-3"><Code>{code}</Code></div><p className="mt-3 max-w-3xl text-[15px] text-ink-2">{note}</p></div>
          </li>))}
      </ol>
      <section id="exit" className="border-t-2 border-ink py-12" aria-labelledby="exit-h"><h2 id="exit-h" className="display text-[clamp(32px,4.5vw,64px)]">Exit codes.</h2>
        <table className="mt-6 w-full max-w-2xl border-collapse text-[15px]"><caption className="sr-only">Exit codes</caption><thead><tr className="border-b-2 border-ink text-left"><th className="label py-2 pr-4 text-[11px]">Code</th><th className="label text-[11px]">Meaning</th></tr></thead><tbody>
          {[["0", "success"], ["2", "validation error"], ["3", "authorization or policy"], ["4", "cryptographic or integrity failure (any dimension FAIL)"], ["5", "chain unavailable or operation pending"], ["6", "restoration failure"]].map(([c, m]) => (<tr key={c} className="border-b border-line"><td className="mono py-2.5 pr-4">{c}</td><td>{m}</td></tr>))}</tbody></table></section>
    </>
  );
}
