import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { loadReport } from "@/lib/evidence";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "https://exeetqi.netlify.app"),
  title: { default: "Exeetqi: survive your supplier, with proof", template: "%s · Exeetqi" },
  description: "A vendor deposits an encrypted recovery package, a trustee independently tests it, a customer restores it. Every step is signed and anchored on QoreChain testnet; anyone can verify.",
  openGraph: { images: ["/featured.png"], title: "Exeetqi: survive your supplier, with proof", type: "website" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const r = loadReport();
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/archivo-wdth.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/martian-mono-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/martian-mono-500.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        <a href="#main" className="skip label absolute -top-24 left-4 z-[60] bg-ink px-4 py-3 text-bg focus:top-3">Skip to content</a>
        <SiteHeader />
        <main id="main" className="mx-auto max-w-[1360px] px-4 sm:px-6">{children}</main>
        <SiteFooter generatedAt={r.generatedAt} />
      </body>
    </html>
  );
}
