import { useEffect, useRef, useState, type ReactNode } from "react";

/** The small "i" beside a heading. What a chart shows and how to read it lives here, so the chart keeps the space. */
export function Info({ title, children }: { title: string; children: ReactNode }) {
  const [open, set] = useState(false), box = useRef<HTMLSpanElement>(null);
  useEffect(() => { if (!open) return; const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) set(false); }, key = (e: KeyboardEvent) => { if (e.key === "Escape") { set(false); box.current?.querySelector("button")?.focus(); } }; addEventListener("pointerdown", out); addEventListener("keydown", key); return () => { removeEventListener("pointerdown", out); removeEventListener("keydown", key); }; }, [open]);
  return <span className="info" ref={box} data-noexport="1"><button type="button" className="ico" aria-expanded={open} aria-label={`About ${title}`} onClick={() => set(!open)}><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.600" /><path d="M10 9.200v4.400M10 6.300v.1" strokeWidth="2" /></svg></button>{open && <span className="info-pop" role="note">{children}</span>}</span>;
}
