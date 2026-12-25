import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface Opt { v: string; l: string; /** heading it sits under */ g?: string }
/** The site's own dropdown, the same on a phone as on a desktop. Long lists get a search box. */
export function Pick({ label, value, onChange, options, wide, className = "" }: { label: string; value: string; onChange: (v: string) => void; options: Opt[]; wide?: boolean; className?: string }) {
  const id = useId(), btn = useRef<HTMLButtonElement>(null), pop = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), typed = useRef({ s: "", t: 0 });
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [at, setAt] = useState(0), [box, setBox] = useState<React.CSSProperties>({}), long = options.length > 12;
  const L = useMemo(() => { const s = q.trim().toLowerCase(); return s ? options.filter((o) => o.l.toLowerCase().includes(s)) : options; }, [options, q]), now = options.find((o) => o.v === value) ?? options[0];
  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return; if (r.bottom < 0 || r.top > innerHeight) { setOpen(false); return; }
    const w = Math.min(innerWidth - 24, Math.max(r.width, 230)), below = innerHeight - r.bottom - 76, up = below < 240 && r.top - 70 > below, room = Math.max(150, Math.min(360, up ? r.top - 76 : below));
    setBox({ width: w, left: Math.max(12, Math.min(r.left, innerWidth - w - 12)), maxHeight: room, ...(up ? { bottom: innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
  }, []);
  const show = () => { setQ(""); setAt(Math.max(0, options.findIndex((o) => o.v === value))); place(); setOpen(true); }, shut = (back = true) => { setOpen(false); if (back) btn.current?.focus({ preventScroll: true }); }, take = (o?: Opt) => { if (o) onChange(o.v); shut(); };
  useLayoutEffect(() => { if (!open) return; const e = long && matchMedia("(pointer: fine)").matches ? pop.current?.querySelector("input") : list.current; e?.focus({ preventScroll: true }); list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" }); }, [open, long]);
  useEffect(() => { if (!open) return; const out = (e: PointerEvent) => { const t = e.target as Node; if (!pop.current?.contains(t) && !btn.current?.contains(t)) setOpen(false); }, move = (e: Event) => { if (!(e.target instanceof Node && pop.current?.contains(e.target))) place(); };
    addEventListener("pointerdown", out); addEventListener("scroll", move, true); addEventListener("resize", place); return () => { removeEventListener("pointerdown", out); removeEventListener("scroll", move, true); removeEventListener("resize", place); }; }, [open, place]);
  const step = (n: number) => { const i = Math.max(0, Math.min(L.length - 1, n)); setAt(i); list.current?.querySelector(`[data-n="${i}"]`)?.scrollIntoView({ block: "nearest" }); };
  const keys = (e: React.KeyboardEvent) => {
    const k = e.key, go: Record<string, () => void> = { ArrowDown: () => step(at + 1), ArrowUp: () => step(at - 1), Home: () => step(0), End: () => step(L.length - 1), Enter: () => take(L[at]), Escape: () => shut() };
    if (k === "Tab") { setOpen(false); return; } if (go[k]) { e.preventDefault(); e.stopPropagation(); go[k](); return; }
    if (!long && k.length === 1) { const t = typed.current; t.s = Date.now() - t.t > 700 ? k : t.s + k; t.t = Date.now(); const i = L.findIndex((o) => o.l.toLowerCase().startsWith(t.s.toLowerCase())); if (i >= 0) step(i); }
  };
  let head = "";
  return <><button ref={btn} type="button" className={`pick ${wide ? "wide-pick" : ""} ${className}`} role="combobox" aria-label={`${label}: ${now?.l ?? ""}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} data-value={value} onClick={() => (open ? shut() : show())} onKeyDown={(e) => { if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); show(); } }}><span>{now?.l}</span><svg viewBox="0 0 12 8" width="11" height="8" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M1 1.500l5 5 5-5" /></svg></button>
    {open && createPortal(<div ref={pop} className="pick-pop" style={box} onKeyDown={keys}>
      {long && <input type="search" value={q} placeholder="Type a name" aria-label={`Search ${label.toLowerCase()}`} onChange={(e) => { setQ(e.target.value); setAt(0); }} />}
      <div ref={list} id={id} role="listbox" aria-label={label} tabIndex={-1} aria-activedescendant={L[at] ? `${id}-${at}` : undefined}>{L.map((o, i) => { const h = o.g && o.g !== head ? (head = o.g) : ""; return <div key={o.v + i} role="presentation">{h && <p role="presentation">{h}</p>}<div role="option" id={`${id}-${i}`} data-n={i} aria-selected={o.v === value} className={i === at ? "at" : ""} onPointerMove={() => i !== at && setAt(i)} onClick={() => take(o)}>{o.l}</div></div>; })}{!L.length && <p role="presentation">No one by that name</p>}</div>
    </div>, document.querySelector(".site") ?? document.body)}</>;
}
export const SEXES: Opt[] = [{ v: "all", l: "Men and women" }, { v: "m", l: "Men" }, { v: "f", l: "Women" }];
