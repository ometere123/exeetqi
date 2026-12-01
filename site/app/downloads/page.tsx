import type { Metadata } from "next";
import { Download } from "lucide-react";
import { PageTitle } from "@/components/page-title";
import { loadManifest } from "@/lib/evidence";
import { HashValue } from "@/components/hash-value";
export const metadata: Metadata = { title: "Downloads" };
const GROUPS: [string, (p: string) => boolean][] = [
  ["Reports", (p) => /^(report|baseline-report)\.json$|proof\.html(\.download)?$/.test(p)],
  ["Case 02 · meridian-demo (restored)", (p) => p.startsWith("meridian-demo/")],
  ["Case 01 · baseline-demo (incomplete, rejected)", (p) => p.startsWith("baseline-demo/")],
  ["Recipient cards and receipts", (p) => p.startsWith("cards/") || p === "RECEIPTS.md"],
];
export default function Downloads() {
  const files = loadManifest().filter((f) => !f.path.endsWith("MANIFEST.json"));
  const seen = new Set<string>();
  return (
    <>
      <PageTitle folio="06 / 07" lede="Public synthetic material only: ciphertext envelopes, signed events, recipient cards and the reports. No archives, no keys, no plaintext. The SHA-256 of each file is listed so you can check what you downloaded.">The proof bundle.</PageTitle>
      <p className="max-w-3xl pt-6 text-[15px] text-ink-2">Note: the host appends one small script tag to every HTML page it serves, so the hosted <code>proof.html</code> pages differ from the repository copies by those bytes (the standalone page&rsquo;s content-security policy blocks that script). For the unmodified offline report, download <code>proof.html.download</code> (saved as <code>proof.html</code>); its SHA-256 below matches the repository file. The JSON, receipts and ciphertext are served byte-for-byte.</p>
      <p className="py-6 text-[15px]"><a href="/evidence/MANIFEST.json" className="label inline-flex min-h-11 min-w-11 items-center text-[11px]">MANIFEST.json</a></p>
      {GROUPS.map(([title, test]) => { const fs = files.filter((f) => test(f.path) && !seen.has(f.path)); fs.forEach((f) => seen.add(f.path)); if (!fs.length) return null; return (
        <section key={title} className="mb-12" aria-label={title}><h2 className="display mb-3 text-[32px]">{title}</h2>
          <ul className="border-t-2 border-ink">{fs.map((f) => (
            <li key={f.path} className="grid gap-2 border-b border-line py-2 md:grid-cols-[minmax(0,1fr)_110px_minmax(0,1.2fr)] md:items-center">
              <a className="mono inline-flex min-h-11 items-center gap-2 break-all text-[12px]" href={`/evidence/${f.path}`} download><Download aria-hidden className="size-4 shrink-0" />{f.path}</a>
              <span className="mono text-[11px] text-ink-2">{f.bytes.toLocaleString("en-US")} bytes</span>
              <HashValue value={f.sha256} label={`${f.path} sha256`} />
            </li>))}</ul></section>); })}
    </>
  );
}
