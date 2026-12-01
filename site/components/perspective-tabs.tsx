"use client";
import { Tabs } from "radix-ui";
import { useEffect, useState } from "react";

export interface Perspective { id: string; label: string; sub: string; content: React.ReactNode }
/** Radix Tabs (arrow keys, roving focus, aria) for the four seats of the guided tour. Deep-linkable via #id. */
export function PerspectiveTabs({ items }: { items: Perspective[] }) {
  const [value, setValue] = useState(items[0]!.id);
  useEffect(() => {
    const sync = () => { const h = location.hash.replace("#", ""); const p = items.find((x) => h === x.id); if (p) setValue(p.id); };
    sync(); window.addEventListener("hashchange", sync); return () => window.removeEventListener("hashchange", sync);
  }, [items]);
  return (
    <Tabs.Root value={value} onValueChange={(v) => { setValue(v); history.replaceState(null, "", `#${v}`); }}>
      <Tabs.List aria-label="Choose a seat" className="grid border-2 border-ink sm:grid-cols-2 lg:grid-cols-4">
        {items.map((p, i) => (
          <Tabs.Trigger key={p.id} value={p.id} className={`min-h-[84px] px-5 py-3 text-left transition-colors duration-150 data-[state=active]:bg-ink data-[state=active]:text-bg data-[state=inactive]:hover:bg-tag ${i ? "border-t-2 border-ink sm:border-t-0 sm:border-l-2" : ""} ${i === 2 ? "sm:border-t-2 sm:border-l-0 lg:border-t-0 lg:border-l-2" : ""} ${i === 3 ? "sm:border-t-2 lg:border-t-0" : ""}`}>
            <span className="label block text-[11px] opacity-70">Seat 0{i + 1}</span>
            <span className="display block text-[26px]">{p.label}</span>
            <span className="block text-[13px] opacity-80">{p.sub}</span>
          </Tabs.Trigger>))}
      </Tabs.List>
      {items.map((p) => (<Tabs.Content key={p.id} value={p.id} className="pt-10 focus-visible:outline-offset-8"><div id={p.id}>{p.content}</div></Tabs.Content>))}
    </Tabs.Root>
  );
}
