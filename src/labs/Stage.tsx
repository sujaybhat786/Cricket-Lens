import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** The top panel of a match. Drag its handle to make it taller; past most of the screen it fills it. */
export function Stage({ title, tabs, children, open = 330 }: { title: ReactNode; tabs?: ReactNode; children: (full: boolean) => ReactNode; open?: number }) {
  const [h, setH] = useState(open), [full, setFull] = useState(false), [drag, setDrag] = useState(false), [fits, setFits] = useState(false), at = useRef({ y: 0, h: 0, moved: 0 }), box = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null);
  const expand = useCallback(() => setFull(true), []), shrink = useCallback(() => { setFull(false); setH(open); }, [open]);
  useEffect(() => { if (!full) return; const o = document.body.style.overflow; document.body.style.overflow = "hidden"; const k = (e: KeyboardEvent) => e.key === "Escape" && shrink(); addEventListener("keydown", k); box.current?.focus(); return () => { document.body.style.overflow = o; removeEventListener("keydown", k); }; }, [full, shrink]);
  useEffect(() => { const e = body.current!, f = () => setFits(e.scrollHeight <= h + 4); f(); const o = new ResizeObserver(f); if (e.firstElementChild) o.observe(e.firstElementChild); return () => o.disconnect(); }, [h, full]);
  const down = (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); at.current = { y: e.clientY, h: full ? innerHeight - 110 : body.current!.clientHeight, moved: 0 }; setDrag(true); };
  const move = (e: React.PointerEvent) => { if (!drag) return; const d = e.clientY - at.current.y; at.current.moved = Math.max(at.current.moved, Math.abs(d)); if (full) { if (d < -90) { setFull(false); setH(Math.max(open, innerHeight * .55)); setDrag(false); } } else setH(Math.max(180, Math.min(innerHeight - 60, at.current.h + d))); };
  const up = () => { if (!drag) return; setDrag(false); if (at.current.moved < 5) { if (full) shrink(); else expand(); } else if (!full && h > innerHeight * .74) expand(); };
  return <div className="stage-slot"><section ref={box} tabIndex={-1} className={`stage ${full ? "full" : ""} ${drag ? "drag" : ""}`} aria-label="Match report">
    <header><h2>{title}</h2>{tabs}<button className="chip" onClick={full ? shrink : expand}>{full ? "Close full screen" : "Full screen"}</button></header>
    <div className={`stage-body ${full || fits ? "" : "cut"}`} ref={body} style={full ? undefined : { maxHeight: h }}><div>{children(full || h > 460)}</div></div>
    <button className="grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setDrag(false)} onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setH((x) => x + 80); } if (e.key === "ArrowUp") { e.preventDefault(); if (full) shrink(); else setH((x) => Math.max(180, x - 80)); } if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (full) shrink(); else expand(); } }} aria-label={full ? "Drag up or press Enter to shrink" : "Drag down to expand, or press Enter for full screen"}><i /><span>{full ? "Drag up to shrink" : matchMedia("(pointer: coarse)").matches ? "Tap or drag for more" : "Drag down for more"}</span></button>
  </section></div>;
}
