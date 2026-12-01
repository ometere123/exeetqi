"use client";
import { Tabs } from "radix-ui";
import { useEffect, useState } from "react";

export interface CasePanel { id: string; label: string; sub: string; content: React.ReactNode }
/** Radix Tabs (keyboard arrows, roving focus, aria) with the Exeetqi look. Deep-linkable via #case-id. */
export function CaseTabs({ panels }: { panels: CasePanel[] }) {
  const [value, setValue] = useState(panels[0]!.id);
  useEffect(() => { const h = location.hash.replace("#", ""); const p = panels.find((x) => h === x.id || h.startsWith(x.id + "-")); if (p) setValue(p.id); }, [panels]);
  useEffect(() => { const f = () => { const h = location.hash.replace("#", ""); const p = panels.find((x) => h === x.id || h.startsWith(x.id + "-")); if (p) setValue(p.id); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, [panels]);
  return (
    <Tabs.Root value={value} onValueChange={(v) => { setValue(v); history.replaceState(null, "", `#${v}`); }}>
      <Tabs.List aria-label="Evidence case" className="grid border-2 border-ink sm:grid-cols-2">
        {panels.map((p, i) => (
          <Tabs.Trigger key={p.id} value={p.id} className={`min-h-[72px] px-5 py-3 text-left transition-colors duration-150 data-[state=active]:bg-ink data-[state=active]:text-bg data-[state=inactive]:hover:bg-tag ${i ? "border-t-2 border-ink sm:border-l-2 sm:border-t-0" : ""}`}>
            <span className="label block text-[11px] opacity-70">Case file 0{i + 1}</span>
            <span className="display block text-[28px]">{p.label}</span>
            <span className="mono block text-[11px] opacity-80">{p.sub}</span>
          </Tabs.Trigger>))}
      </Tabs.List>
      {panels.map((p) => (<Tabs.Content key={p.id} value={p.id} className="pt-10 focus-visible:outline-offset-8">{p.content}</Tabs.Content>))}
    </Tabs.Root>
  );
}
