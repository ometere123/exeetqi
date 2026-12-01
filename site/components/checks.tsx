import { Check, X, HelpCircle } from "lucide-react";
import type { Check as C } from "@exeetqi/core/contract";

const meta = { pass: { Icon: Check, label: "Pass", cls: "text-ink" }, fail: { Icon: X, label: "Fail", cls: "text-fail" }, skipped: { Icon: HelpCircle, label: "Not computed", cls: "text-ink-2" } } as const;
export function ChecksList({ checks }: { checks: C[] }) {
  return (
    <ul className="border-t border-line">
      {checks.map((c) => { const m = meta[c.state]; return (
        <li key={c.id} className="grid grid-cols-[104px_minmax(0,1fr)] gap-3 border-b border-line py-3 text-[15px]">
          <span className={`label flex items-start gap-1.5 text-[11px] ${m.cls}`}><m.Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.6} />{m.label}</span>
          <div className="min-w-0 break-words"><strong className="font-medium">{c.label}</strong> <span className="mono text-[11px] text-ink-2">{c.id}</span>
            {c.detail && <p className="mt-1 text-sm text-ink-2">{c.detail}</p>}
            {c.state === "fail" && (<dl className="mono mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[12px]"><dt className="label text-[10px] text-ink-2">Expected</dt><dd className="break-all border-l-4 border-ink bg-sheet px-2 py-0.5">{c.expected}</dd><dt className="label text-[10px] text-ink-2">Actual</dt><dd className="break-all border-l-4 border-fail bg-sheet px-2 py-0.5">{c.actual}</dd></dl>)}
          </div>
        </li>); })}
    </ul>
  );
}
