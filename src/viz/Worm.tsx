import { useMemo, useState } from "react";
import { scaleLinear } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";
import type { Delivery, Innings } from "../data/types";
import { fell } from "../data/analytics";
import { useFmt } from "../data/format";
import { C, TEAM, describeBall, useWidth } from "./common";
import { useTip } from "../components/Tooltip";
import { useStore } from "../state/store";

const M = { t: 26, r: 62, b: 28, l: 38 };
interface Pt { x: number; runs: number; inn: number; d: Delivery }

/** Runs through every innings with the win-probability ribbon behind them. The bright marker is the replay. */
export function Worm({ innings, code, cursor }: { innings: Innings[]; code: string; cursor?: { inn: number; ball: number } | null }) {
  const { show, hide } = useTip(), openDrawer = useStore((s) => s.openDrawer), fmt = useFmt(), [ref, W] = useWidth(), H = W < 560 ? 300 : 380, [hover, setHover] = useState<Pt | null>(null);
  const series = useMemo(() => innings.map((q, inn) => { let n = 0; return q.deliveries.map((d): Pt => { if (d.ek !== "wides" && d.ek !== "noballs") n++; return { x: n / 6, runs: d.cr, inn, d }; }); }), [innings]);
  const target = innings.at(-1)?.target ?? null, maxOv = Math.max(fmt.key === "Test" ? 0 : fmt.overs, ...series.map((s) => s.at(-1)?.x ?? 0)), top = Math.max(target ?? 0, ...series.map((s) => s.at(-1)?.runs ?? 0)) * 1.06;
  const G = useMemo(() => {
    const xs = scaleLinear([0, maxOv], [M.l, W - M.r]), ys = scaleLinear([0, top], [H - M.b, M.t]), yw = scaleLinear([0, 1], [H - M.b, M.t]);
    const L = line<Pt>().x((p) => xs(p.x)).y((p) => ys(p.runs)).curve(curveMonotoneX), A = area<Pt>().x((p) => xs(p.x)).y0(yw(.5)).y1((p) => yw(p.d.wp ?? .5)).curve(curveMonotoneX);
    return { xs, ys, paths: series.map((s) => L(s) ?? ""), ribbon: series.map((s) => (s[0]?.d.wp == null ? null : A(s))) };
  }, [series, W, H, maxOv, top]);
  const { xs, ys } = G, near = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top; let best: Pt | null = null, bd = 1e9;
    for (const s of series) for (const p of s) { const d = Math.abs(xs(p.x) - px) + Math.abs(ys(p.runs) - py) * .25; if (d < bd) { bd = d; best = p; } }
    setHover(best); if (best) { const { d } = best, q = innings[best.inn]; show(e.clientX, e.clientY, <div><div className="tt-head">{q.label} · {d.ov}.{d.b}</div>{describeBall(d)}<div style={{ color: "var(--ink-3)", marginTop: 3 }}>{d.cr}/{d.cw}{d.wp != null && ` · ${code} win chance ${(d.wp * 100).toFixed(0)}%`}</div></div>); }
  };
  const cur = cursor && series[cursor.inn]?.[cursor.ball], ends = series.map((s, i) => ({ i, p: s.at(-1) })).filter((e) => e.p).sort((a, b) => ys(a.p!.runs) - ys(b.p!.runs));
  let ly = -99;
  return <div ref={ref}><svg className="worm" width={W} height={H} style={{ cursor: "crosshair", touchAction: "pan-y", display: "block" }} onPointerMove={near} onPointerLeave={() => { setHover(null); hide(); }} role="img" aria-label={`Runs by over: ${innings.map((q) => `${q.label} ${q.total} for ${q.wickets}`).join(", ")}`}
    onClick={() => hover && openDrawer({ title: `${innings[hover.inn].label}, over ${hover.d.ov + 1}`, balls: innings[hover.inn].deliveries.filter((b) => b.ov === hover.d.ov) })}>
    <defs>{TEAM.map((c, i) => <linearGradient key={i} id={`rib${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity=".3" /><stop offset=".5" stopColor={c} stopOpacity=".03" /><stop offset="1" stopColor={c} stopOpacity=".3" /></linearGradient>)}</defs>
    {G.ribbon.map((d, i) => d && <path key={i} d={d} fill={`url(#rib${innings[i].t})`} />)}
    {ys.ticks(5).map((t) => <g key={t}><line className="grid-line" x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} /><text x={M.l - 7} y={ys(t) + 4} textAnchor="end">{t}</text></g>)}
    {xs.ticks(W < 500 ? 5 : 10).filter(Number.isInteger).map((t) => <text key={t} x={xs(t)} y={H - 8} textAnchor="middle">{t}</text>)}
    {target != null && <g><line x1={M.l} x2={W - M.r} y1={ys(target)} y2={ys(target)} stroke={C.gold} strokeDasharray="6 5" opacity=".7" /><text x={M.l + 6} y={ys(target) - 6} style={{ fill: C.gold }}>target {target}</text></g>}
    {G.paths.map((d, i) => <g key={`${innings[i].label}${i}`}><path d={d} fill="none" stroke={TEAM[innings[i].t]} strokeWidth="7" opacity=".16" strokeLinecap="round" /><path className="draw" pathLength={1} d={d} fill="none" stroke={TEAM[innings[i].t]} strokeWidth="2.6" strokeLinecap="round" style={{ animationDelay: `${i * .35}s`, opacity: innings[i].nth ? .72 : 1 }} /></g>)}
    {series.flat().filter((p) => fell(p.d)).map((p, i) => <g key={i}><circle cx={xs(p.x)} cy={ys(p.runs)} r="8" fill={C.wkt} opacity=".25" /><circle cx={xs(p.x)} cy={ys(p.runs)} r="3.6" fill={C.wkt} stroke={C.bg} strokeWidth="1.5" /></g>)}
    {ends.map(({ i, p }) => { const y = Math.max(ly + 14, ys(p!.runs) + 4); ly = y; return <text key={i} x={xs(p!.x) + 9} y={y} style={{ fill: TEAM[innings[i].t], fontWeight: 600 }}>{innings[i].code} {p!.runs}</text>; })}
    {cur && <g pointerEvents="none"><line x1={xs(cur.x)} x2={xs(cur.x)} y1={M.t} y2={H - M.b} stroke={C.ink} strokeWidth="1.5" /><circle cx={xs(cur.x)} cy={ys(cur.runs)} r="7" fill={C.ink} stroke={TEAM[innings[cur.inn].t]} strokeWidth="3" /></g>}
    {hover && <circle cx={xs(hover.x)} cy={ys(hover.runs)} r="6" fill="none" stroke={C.ink} strokeWidth="2" pointerEvents="none" />}
  </svg></div>;
}
