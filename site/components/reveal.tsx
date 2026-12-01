"use client";
import { useEffect, useRef } from "react";
/** One-shot 8px fade-up (and line-draw for children with .draw-line) when the block enters the viewport. */
export function Reveal({ children, className = "", as: Tag = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "section" | "ol" | "ul" }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    // Content is visible by default. Only blocks that start below the fold are hidden, and only once JS is running.
    if (typeof IntersectionObserver === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches || el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add("pre");
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("in-view"); io.unobserve(e.target); } }, { threshold: 0.12 });
    io.observe(el); return () => io.disconnect();
  }, []);
  const T = Tag as React.ElementType;
  return <T ref={ref} className={`reveal ${className}`}>{children}</T>;
}
