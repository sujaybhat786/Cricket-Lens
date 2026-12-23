import { useMemo, useState } from "react";
import type { Delivery } from "../data/types";
import { NON_BOWLER_WICKETS } from "../data/analytics";
import { C, describeBall, heat } from "./common";
import { useTip } from "../components/Tooltip";
import { useStore } from "../state/store";

const W = 420, H = 440, TOP = 62, BOT = 410;
/** Bowler's-eye view: the batter's stumps are far away, short balls land near you. */
const P = (line: number, len: number): [number, number, number] => { const t = len / 12.5, z = 1 / (1 + (1 - t) * 1.35), z0 = 1 / 2.35, k = (z - z0) / (1 - z0); return [W / 2 + (line / 1.4) * 168 * z, TOP + (BOT - TOP) * k, z]; };
const quad = (a: number, b: number, c: number, d: number) => [P(a, c), P(b, c), P(b, d), P(a, d)].map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
const BANDS: [number, number, string][] = [[0, 2, "Yorker"], [2, 5, "Full"], [5, 8, "Good"], [8, 10, "Back of a length"], [10, 12.5, "Short"]], NL = 5, NN = 6;

/** Pitch map. MODELLED positions, REAL outcomes. */
export function PitchMap({ balls, title }: { balls: Delivery[]; title?: string }) {
  const { show, hide } = useTip(), openDrawer = useStore((s) => s.openDrawer), [mode, setMode] = useState<"balls" | "runs" | "threat">("balls");
  const wkt = (d: Delivery) => !!d.wk && !NON_BOWLER_WICKETS.includes(d.wk.kind);
  const cells = useMemo(() => { const c = Array.from({ length: NL * NN }, () => ({ r: 0, w: 0, l: [] as Delivery[] })); for (const d of balls) { const i = Math.max(0, Math.min(NL - 1, Math.floor(((d.pm[0] + 1.4) / 2.8) * NL))), j = Math.max(0, Math.min(NN - 1, Math.floor((d.pm[1] / 12) * NN))), q = c[j * NL + i]; q.r += d.rt; q.w += +wkt(d); q.l.push(d); } return c; }, [balls]);
  const val = (c: (typeof cells)[0]) => (mode === "runs" ? c.r : c.w), top = Math.max(1, ...cells.map(val)), dense = balls.length > 420, wk = balls.filter(wkt), rest = balls.filter((d) => !wkt(d));
  const col = (d: Delivery) => (d.bd === 6 ? C.six : d.bd ? C.four : d.rt === 0 ? C.ink : C.run);
  const tip = (d: Delivery) => (e: React.PointerEvent) => show(e.clientX, e.clientY, <div><div className="tt-head">{d.when ?? `${d.ov}.${d.b}`}</div>{describeBall(d)}<div style={{ color: "var(--gold)" }}>position modelled, outcome real</div></div>);
  const open = (d: Delivery) => openDrawer({ title: `Ball ${d.ov}.${d.b}${title ? `: ${title}` : ""}`, subtitle: "Where it pitched is modelled from the bowler's type and the outcome", balls: [d] });
  return <div>
    <div className="chip-row" style={{ marginBottom: 8 }} data-noexport="1">{([["balls", "Every ball"], ["runs", "Where runs come"], ["threat", "Where wickets come"]] as const).map(([k, l]) => <button key={k} className={`chip ${mode === k ? "active" : ""}`} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}</div>
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 480, display: "block", margin: "0 auto" }} role="img" aria-label={`Pitch map${title ? ` for ${title}` : ""}: ${balls.length} balls, ${wk.length} wickets. Positions are modelled.`}>
      <defs><linearGradient id="strip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5d5336" /><stop offset="1" stopColor="#c0aa72" /></linearGradient><linearGradient id="field" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#04100a" /><stop offset="1" stopColor="#0d3521" /></linearGradient><filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9" /></filter><filter id="pglow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
      <rect width={W} height={H} rx="12" fill="url(#field)" />
      <polygon points={quad(-1.15, 1.15, -.6, 12.5)} fill="url(#strip)" opacity=".5" />
      {BANDS.map(([a, b, l], i) => <g key={l}>{i % 2 === 0 && <polygon points={quad(-1.15, 1.15, a, b)} fill="#fff" opacity=".045" />}<text x="10" y={(P(0, a)[1] + P(0, b)[1]) / 2 + 4}>{l}</text></g>)}
      <polygon points={quad(-1.15, 1.15, 1.2, 1.26)} fill={C.ink} opacity=".7" /><polygon points={quad(-1.15, 1.15, -.02, .03)} fill={C.ink} opacity=".7" />
      {mode !== "balls" && cells.map((c, i) => val(c) > 0 && <polygon key={i} points={quad(((i % NL) / NL) * 2.8 - 1.4, ((i % NL + 1) / NL) * 2.8 - 1.4, Math.floor(i / NL) * 2, Math.floor(i / NL) * 2 + 2)} fill={mode === "threat" ? C.wkt : heat(val(c) / top)} opacity={.18 + .6 * (val(c) / top)} filter="url(#soft)" onClick={() => openDrawer({ title: `This patch${title ? `: ${title}` : ""}`, subtitle: "Positions are modelled", balls: c.l })} />)}
      {[-.09, 0, .09].map((o) => { const [x, y] = P(o, 0); return <rect key={o} x={x - 1.6} y={y - 34} width="3.2" height="34" rx="1.4" fill={C.ink} />; })}<rect x={P(-.09, 0)[0] - 2} y={P(0, 0)[1] - 36} width={P(.09, 0)[0] - P(-.09, 0)[0] + 4} height="2.4" fill={C.six} />
      {dense ? [C.run, C.ink, C.four, C.six].map((c) => <path key={c} d={rest.filter((d) => col(d) === c).map((d) => { const [x, y] = P(...d.pm); return `M${x.toFixed(1)} ${y.toFixed(1)}h0`; }).join("")} stroke={c} strokeWidth="4.5" strokeLinecap="round" opacity={mode === "balls" ? (c === C.ink ? .3 : .55) : .12} />)
        : rest.map((d, i) => { const [x, y, z] = P(...d.pm); return <circle key={i} className="pip" cx={x} cy={y} r={3 + z * 3} fill={col(d)} opacity={mode === "balls" ? .72 : .2} style={{ animationDelay: `${Math.min(1.2, i * .01)}s`, transformOrigin: `${x}px ${y}px`, cursor: "pointer" }} onPointerMove={tip(d)} onPointerLeave={hide} onClick={() => open(d)} />; })}
      {wk.map((d, i) => { const [x, y, z] = P(...d.pm); return <g key={i} filter={wk.length < 60 ? "url(#pglow)" : undefined} style={{ cursor: "pointer" }} onPointerMove={tip(d)} onPointerLeave={hide} onClick={() => open(d)}>{wk.length < 40 && <line x1={x} y1={y} x2={x} y2={y - 30 * z} stroke={C.wkt} strokeWidth="2" />}<circle cx={x} cy={y} r={3.5 + z * 3.5} fill={C.wkt} stroke={C.bg} /></g>; })}
      <text x={W / 2 - 150} y={H - 10}>Leg side</text><text x={W / 2 + 150} y={H - 10} textAnchor="end">Off side</text>
    </svg>
    <div className="legend">{([[C.wkt, "Wicket"], [C.six, "Six"], [C.four, "Four"], [C.ink, "Dot"], [C.run, "Other runs"]] as const).map(([c, l]) => <span key={l}><i style={{ background: c }} />{l}</span>)}</div>
  </div>;
}
