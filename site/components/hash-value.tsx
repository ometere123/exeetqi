"use client";
import { useState } from "react";
import { Copy, Maximize2, Minimize2 } from "lucide-react";
import { short } from "@/lib/format";

/** Long hash: shortened by default, full value one click away and selectable, one-click copy with fallback; full value is always printed. */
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
  const btn = "no-print inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 border border-ink px-2.5 label text-[11px] transition-colors duration-150 hover:bg-ink hover:text-bg [&_svg]:size-3.5";
  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-1 align-middle">
      <code className={`hash-short mono text-[13px] ${open ? "hidden" : ""}`} title={label}>{short(value)}</code>
      <code className={`hash-full mono w-full select-all break-all border border-line bg-sheet p-2 text-[13px] ${open ? "block" : "hidden"}`} aria-label={`${label} (full)`}>{value}</code>
      <button type="button" className={btn} aria-pressed={open} aria-label={`${open ? "Show short" : "Show full"} ${label}`} onClick={() => setOpen((o) => !o)}>{open ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}{open ? "Short" : "Full"}</button>
      <button type="button" className={btn} aria-label={`Copy ${label}`} onClick={copy}><Copy aria-hidden />Copy</button>
      <span role="status" className="label text-[11px]">{msg}</span>
    </span>
  );
}
