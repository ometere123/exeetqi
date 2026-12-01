import type { Metadata } from "next";
import "./globals.css";
import { Shell } from "@/components/shell";
import { loadReport } from "@/lib/evidence";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Exeetqi: software continuity you can verify", template: "%s · Exeetqi" },
  description: "A vendor deposits an encrypted recovery package, a trustee independently tests it, a customer restores it. Every step is signed and anchored on QoreChain testnet; anyone can verify.",
  openGraph: { images: ["/featured.png"] },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const r = loadReport();
  return (<html lang="en"><body><Shell generatedAt={r.generatedAt}>{children}</Shell></body></html>);
}
