import { useMemo, useState } from "react";
import type { Delivery } from "../data/types";
import { C, describeBall, runColor } from "./common";
import { useTip } from "../components/Tooltip";
import { useStore } from "../state/store";

const R = 200, CX = 260, NAMES = ["Straight", "Cover", "Point", "Third", "Fine leg", "Square leg", "Midwicket", "Long-on"];
const sectorOf = (d: Delivery) => Math.floor(((d.wh![0] + 22.5) % 360) / 45) % 8;
const label = (i: number, hand: string) => NAMES[hand === "L" ? (8 - i) % 8 : i];

/** Wagon wheel. MODELLED directions, REAL runs. Tilted like a broadcast camera, or flat. */
export function WagonWheel({ balls, title, batHand = "R", compact, mixed }: { balls: Delivery[]; title?: string; batHand?: string; compact?: boolean; mixed?: boolean }) {
  const { show, hide } = useTip(), openDrawer = useStore((s) => s.openDrawer), [mode, setMode] = useState<"all" | "b" | "6">("all"), [flat, setFlat] = useState(false);
  const shots = useMemo(() => balls.filter((d) => d.wh && d.rb > 0 && (mode === "all" || (mode === "b" ? d.bd : d.bd === 6))).sort((a, b) => a.rb - b.rb), [balls, mode]);
  const T = flat ? 1 : .56, CY = flat ? 226 : 190, H = flat ? 452 : 336, dense = shots.length > 420;
  const P = (deg: number, r: number, z = 0): [number, number] => { const a = (deg * Math.PI) / 180; return [CX + R * r * Math.sin(a), CY - R * r * Math.cos(a) * T - z * (flat ? 0 : 1)]; };
  const S = useMemo(() => { const s = Array.from({ length: 8 }, () => ({ r: 0, b: [] as Delivery[] })); for (const d of shots) { const q = s[sectorOf(d)]; q.r += d.rb; q.b.push(d); } return s; }, [shots]), total = S.reduce((a, s) => a + s.r, 0), top = Math.max(1, ...S.map((s) => s.r));
  const arc = (i: number, r: number) => { const p = Array.from({ length: 10 }, (_, k) => P(i * 45 - 22.5 + k * 5, r)); return `M${CX} ${CY}${p.map((q) => `L${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("")}Z`; };
  /** Sixes sail, fours skim, the rest run along the ground. */
  const shot = (d: Delivery) => { const [x, y] = P(d.wh![0], Math.min(d.bd === 6 ? 1.1 : 1, d.wh![1])), lift = flat ? 0 : d.bd === 6 ? 118 : d.bd === 4 ? 16 : 0, mx = (CX + x) / 2, my = (CY + y) / 2 - lift; return `M${CX} ${CY}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; };
  const ring = (r: number) => ({ cx: CX, cy: CY, rx: R * r, ry: R * r * T });
  return <div>
    <div className="chip-row" style={{ marginBottom: 8 }} data-noexport="1">
      {([["all", "All runs"], ["b", "Boundaries"], ["6", "Sixes"]] as const).map(([k, l]) => <button key={k} className={`chip ${mode === k ? "active" : ""}`} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}
      <button className="chip" aria-pressed={flat} onClick={() => setFlat(!flat)}>{flat ? "3D view" : "Flat view"}</button>
      {!compact && <span className="mono hint">{mixed ? "Right-handers off side right, left-handers mirrored" : batHand === "L" ? "Left-hander: off side on the left" : "Right-hander: off side on the right"}</span>}
    </div>
    <svg viewBox={`0 0 520 ${H}`} style={{ width: "100%", maxWidth: 620, display: "block", margin: "0 auto" }} role="img" aria-label={`Wagon wheel${title ? ` for ${title}` : ""}: ${total} runs. Directions are modelled.`}>
      <defs><radialGradient id="turf"><stop offset="0" stopColor="#0f3a25" /><stop offset=".7" stopColor="#0a2418" /><stop offset="1" stopColor="#06150e" /></radialGradient><filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      {!flat && <ellipse cx={CX} cy={CY + 12} rx={R * 1.1} ry={R * 1.1 * T} fill="#020403" />}
      <ellipse {...ring(1.07)} fill="url(#turf)" stroke="#123824" />
      {[.3, .52, .74, .9].map((r) => <ellipse key={r} {...ring(r)} fill="none" stroke="#1a5136" strokeWidth="9" opacity=".22" />)}
      <ellipse {...ring(.58)} fill="none" stroke={C.ink} strokeDasharray="4 6" opacity=".25" />
      {S.map((s, i) => s.r > 0 && <path key={i} className="wedge" d={arc(i, .3 + .7 * (s.r / top))} fill={C.six} opacity={.05 + .17 * (s.r / top)} style={{ cursor: "pointer", animationDelay: `${i * .05}s` }}
        onPointerMove={(e) => show(e.clientX, e.clientY, <div><div className="tt-head">{mixed ? "This side of the ground" : label(i, batHand)}</div>{s.r} runs from {s.b.length} scoring shots<div style={{ color: "var(--gold)" }}>directions modelled</div></div>)} onPointerLeave={hide} onClick={() => openDrawer({ title: `${mixed ? "Sector" : label(i, batHand)}${title ? `: ${title}` : ""}`, subtitle: "Directions are modelled. Runs and bowlers are real.", balls: s.b })} />)}
      <ellipse {...ring(1)} fill="none" stroke={C.ink} strokeWidth="2.5" opacity=".85" filter="url(#glow)" />
      <polygon points={[P(-28, .085), P(28, .085), P(152, .085), P(208, .085)].map((p) => p.join()).join(" ")} fill="#d8c48a" opacity=".85" />
      {dense ? [[C.run, (d: Delivery) => !d.bd, .9, .3], [C.four, (d: Delivery) => d.bd === 4, 1.2, .55], [C.six, (d: Delivery) => d.bd === 6, 1.5, .8]].map(([c, f, w, o]) => <path key={c as string} d={shots.filter(f as (d: Delivery) => boolean).map(shot).join("")} fill="none" stroke={c as string} strokeWidth={w as number} opacity={o as number} pointerEvents="none" />)
        : shots.map((d, i) => <path key={i} className="shot" pathLength={1} d={shot(d)} fill="none" stroke={runColor({ ...d, wk: null })} strokeWidth={d.bd === 6 ? 2.4 : d.bd ? 1.9 : 1.1} opacity={d.bd ? .95 : .42} filter={d.bd === 6 && shots.length < 160 ? "url(#glow)" : undefined} style={{ animationDelay: `${Math.min(1.3, i * .012)}s` }}
          onPointerMove={(e) => show(e.clientX, e.clientY, <div><div className="tt-head">{d.when ?? `${d.ov}.${d.b}`} · {d.rb} run{d.rb > 1 ? "s" : ""}</div>{describeBall(d)}<div style={{ color: "var(--gold)" }}>direction modelled, runs real</div></div>)} onPointerLeave={hide} />)}
      {!mixed && S.map((s, i) => { const [x, y] = P(i * 45, 1.2); return s.r > 0 && <text key={i} x={x} y={y + 4} textAnchor="middle" pointerEvents="none" style={{ fill: s.r === top ? C.six : undefined, fontSize: 13, fontWeight: 600 }}>{Math.round((s.r / total) * 100)}%</text>; })}
      <circle cx={CX} cy={CY} r="4.5" fill={C.ink} />
      {!shots.length && <text x={CX} y={CY + 40} textAnchor="middle" style={{ fontSize: 14 }}>No scoring shots here</text>}
    </svg>
    <div className="legend">{([[C.six, "Six"], [C.four, "Four"], [C.run, "Ones to threes"]] as const).map(([c, l]) => <span key={l}><i style={{ background: c }} />{l}</span>)}</div>
  </div>;
}
