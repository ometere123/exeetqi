import { Check, X, HelpCircle } from "lucide-react";
import type { Check as C } from "@exeetqi/core/contract";

const meta = { pass: { Icon: Check, label: "Pass", cls: "text-teal" }, fail: { Icon: X, label: "Fail", cls: "text-rust" }, skipped: { Icon: HelpCircle, label: "Not computed", cls: "text-ochre" } } as const;
export function ChecksList({ checks }: { checks: C[] }) {
  return (
    <ul className="border-t border-hair">
      {checks.map((c) => { const m = meta[c.state]; return (
        <li key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 border-b border-hair py-3 text-sm">
          <span className={`flex min-w-[88px] items-start gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] ${m.cls}`}><m.Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.4} />{m.label}</span>
          <div className="min-w-0 break-words"><strong className="font-semibold">{c.label}</strong> <span className="text-ink-2">({c.id})</span>
            {c.detail && <p className="mt-1 text-[13px] text-ink-2">{c.detail}</p>}
            {c.state === "fail" && (<dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 font-mono text-[13px]"><dt className="text-[11px] uppercase text-ink-2">Expected</dt><dd className="break-all border-l-[3px] border-teal bg-sheet px-1.5">{c.expected}</dd><dt className="text-[11px] uppercase text-ink-2">Actual</dt><dd className="break-all border-l-[3px] border-rust bg-sheet px-1.5">{c.actual}</dd></dl>)}
          </div>
        </li>); })}
    </ul>
  );
}
