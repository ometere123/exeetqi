"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const NAV = [["/", "Overview"], ["/lifecycle/", "Lifecycle"], ["/evidence/", "Evidence"], ["/reproduce/", "Reproduce"], ["/downloads/", "Downloads"], ["/limits/", "Limits"]] as const;
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Primary"><ul className="flex flex-wrap">
      {NAV.map(([href, label]) => { const cur = path === href || path === href.slice(0, -1) && href !== "/"; return (
        <li key={href}><Link href={href} aria-current={cur ? "page" : undefined} className={`inline-flex min-h-11 items-center border-b-4 px-3 font-mono text-xs uppercase tracking-[0.08em] no-underline ${cur ? "border-ink text-ink" : "border-transparent text-ink-2 hover:border-hair"}`}>{label}</Link></li>); })}
    </ul></nav>
  );
}
