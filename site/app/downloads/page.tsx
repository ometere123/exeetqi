import type { Metadata } from "next";
import { Download } from "lucide-react";
import { PageHead } from "@/components/shell";
import { loadManifest } from "@/lib/evidence";
import { HashValue } from "@/components/hash-value";
export const metadata: Metadata = { title: "Downloads" };
export default function Downloads() {
  const files = loadManifest().filter((f) => !f.path.endsWith("MANIFEST.json"));
  return (
    <>
      <PageHead folio="05 / 06" title="The published evidence, file by file" lede="Public synthetic material only: ciphertext envelopes, signed events, recipient cards and the two reports. No archives, no keys, no plaintext." />
      <p className="mb-6 text-sm text-ink-2">SHA-256 of each file is listed so you can check what you downloaded. <a href="/evidence/MANIFEST.json">MANIFEST.json</a></p>
      <ul className="border-t-2 border-ink">{files.map((f) => (
        <li key={f.path} className="grid gap-2 border-b border-hair py-3 md:grid-cols-[minmax(0,1fr)_100px_minmax(0,1.2fr)] md:items-center">
          <a className="inline-flex min-h-11 items-center gap-2 break-all font-mono text-[13px]" href={`/evidence/${f.path}`} download><Download aria-hidden className="size-4 shrink-0" />{f.path}</a>
          <span className="font-mono text-xs text-ink-2">{f.bytes.toLocaleString("en-US")} bytes</span>
          <HashValue value={f.sha256} label={`${f.path} sha256`} />
        </li>))}</ul>
    </>
  );
}
