"use client";
import { useState } from "react";
import { Copy, Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { short } from "@/lib/format";

/** Long hash: shortened by default, full value one click away and selectable, one-click copy with fallback. Full value always printed. */
export function HashValue({ value, label }: { value: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  async function copy() {
    let ok = false;
    try { await navigator.clipboard.writeText(value); ok = true; } catch {
      const t = document.createElement("textarea"); t.value = value; t.readOnly = true; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); try { ok = document.execCommand("copy"); } catch {} document.body.removeChild(t);
    }
    setMsg(ok ? "Copied" : "Copy failed: select the full value"); setTimeout(() => setMsg(""), 2500);
  }
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 align-middle">
      <code className={`hash-short font-mono text-sm ${open ? "hidden" : ""}`} title={label}>{short(value)}</code>
      <code className={`hash-full w-full select-all break-all border border-hair bg-sheet p-2 font-mono text-sm ${open ? "block" : "hidden"}`} aria-label={`${label} (full)`}>{value}</code>
      <Button type="button" className="no-print" aria-pressed={open} aria-label={`${open ? "Show short" : "Show full"} ${label}`} onClick={() => setOpen((o) => !o)}>
        {open ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}{open ? "Short" : "Full"}
      </Button>
      <Button type="button" className="no-print" aria-label={`Copy ${label}`} onClick={copy}><Copy aria-hidden />Copy</Button>
      <span role="status" className="font-mono text-xs text-teal">{msg}</span>
    </span>
  );
}
