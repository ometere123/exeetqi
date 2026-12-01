"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { NAV, REPO } from "@/lib/site";
import { Button } from "@/components/ui/button";

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href.slice(0, -1)));

function Wordmark() {
  return (
    <Link href="/" aria-label="Exeetqi, home" className="group inline-flex min-h-11 items-center gap-3 no-underline hover:bg-transparent">
      <span aria-hidden className="hole transition-colors duration-150 group-hover:bg-tag" />
      <span className="display text-[30px] leading-none">Exeetqi</span>
    </Link>
  );
}

export function SiteHeader() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 8); f(); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  useEffect(() => { setOpen(false); }, [path]);
  return (
    <header className={`sticky top-0 z-40 bg-bg transition-[border-color] duration-150 ${scrolled ? "border-b-2 border-ink" : "border-b border-line"}`}>
      <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-6 px-4 sm:px-6">
        <Wordmark />
        <nav aria-label="Primary" className="hidden min-[1120px]:block">
          <ul className="flex items-center">
            {NAV.filter((l) => l.desktop).map((l) => { const cur = isActive(path, l.href); return (
              <li key={l.href}>
                <Link href={l.href} aria-current={cur ? "page" : undefined}
                  className={`label inline-flex min-h-11 items-center gap-1.5 px-2.5 text-[11px] no-underline transition-colors duration-150 min-[1280px]:px-3 ${cur ? "bg-tag text-ink" : "text-ink hover:bg-ink hover:text-bg"}`}>
                  <span aria-hidden className="opacity-100 underline-offset-0">{l.n}</span><span>{l.label}</span>
                </Link>
              </li>); })}
          </ul>
        </nav>
        <div className="hidden items-center gap-1 min-[1120px]:flex">
          <Button asChild variant="quiet"><a href={REPO} rel="noopener noreferrer">Source<ArrowUpRight aria-hidden /></a></Button>
          <Button asChild variant="solid"><Link href="/reproduce/">Verify it</Link></Button>
        </div>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild>
            <button type="button" aria-label="Open menu" className="inline-flex size-11 items-center justify-center border-2 border-ink min-[1120px]:hidden"><Menu aria-hidden className="size-5" /></button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="menu-veil fixed inset-0 z-50 bg-ink/40 min-[1120px]:hidden" />
            <Dialog.Content aria-describedby={undefined} className="menu-panel on-dark fixed inset-y-0 right-0 z-50 flex w-[min(100%,420px)] flex-col bg-graphite text-bg min-[1120px]:hidden">
              <div className="flex h-[72px] items-center justify-between px-4">
                <Dialog.Title className="label text-[11px] text-bg">Index</Dialog.Title>
                <Dialog.Close asChild><button type="button" aria-label="Close menu" className="inline-flex size-11 items-center justify-center border-2 border-bg"><X aria-hidden className="size-5" /></button></Dialog.Close>
              </div>
              <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-4">
                <ul className="border-t border-bg/30">
                  {NAV.map((l) => { const cur = isActive(path, l.href); return (
                    <li key={l.href} className="border-b border-bg/30">
                      <Dialog.Close asChild>
                        <Link href={l.href} aria-current={cur ? "page" : undefined} className={`flex min-h-[64px] items-baseline gap-4 py-3 no-underline hover:bg-transparent ${cur ? "text-tag" : "text-bg"}`}>
                          <span className="label w-8 text-[11px] opacity-70">{l.n}</span>
                          <span className="display text-[44px]">{l.label}</span>
                        </Link>
                      </Dialog.Close>
                    </li>); })}
                </ul>
              </nav>
              <div className="flex gap-3 border-t border-bg/30 p-4">
                <Button asChild onDark className="flex-1"><a href={REPO} rel="noopener noreferrer">Source<ArrowUpRight aria-hidden /></a></Button>
                <Dialog.Close asChild><Button asChild onDark className="flex-1 bg-tag text-ink border-tag"><Link href="/reproduce/">Verify it</Link></Button></Dialog.Close>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
    </header>
  );
}
