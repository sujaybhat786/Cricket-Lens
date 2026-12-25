import { useId, useMemo, useState } from "react";
import { scaleLinear } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";
import type { Delivery, Innings, KeyMoment } from "../data/types";
import { C, TEAM, describeBall, useWidth } from "./common";
import { useTip } from "../components/Tooltip";

const last = (s: string) => s.split(" ").pop()!;
const brief = (k: KeyMoment) => (k.wk ? `${last(k.wk.out)} out` : /fifty|hundred/i.test(k.desc) ? `${last(k.bat)} ${/hundred/i.test(k.desc) ? "hundred" : "fifty"}` : k.rb === 6 ? `${last(k.bat)} six` : k.rb === 4 ? `${last(k.bat)} four` : k.desc).slice(0, 26);

/** The few balls that turned the match, pinned to a curve. Dots always show; a name shows where there is room for it. */
export function Turns({ list, W, top, bottom, seek }: { list: { x: number; y: number; k: KeyMoment }[]; W: number; top: number; bottom: number; seek?: (p: number) => void }) {
  const { show, hide } = useTip(), L = [...list].sort((a, b) => a.k.i - b.k.i), used: [number, number, number, number][] = list.map(({ x, y }) => [x - 7, y - 7, x + 7, y + 7]);
  return <g>{L.map(({ x, y, k }) => {
    const t = brief(k), w = t.length * 7.1 + 8, spot = [[0, -30], [0, 36], [0, -52], [0, 58], [w * .6, -30], [-w * .6, -30], [w * .6, 36], [-w * .6, 36]].map(([dx, dy]) => { const cx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x + dx)), cy = y + dy; return { cx, cy, r: [cx - w / 2, cy - 12, cx + w / 2, cy + 6] as [number, number, number, number] }; }).find(({ r }) => r[1] > top && r[3] < bottom && !used.some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]));
    if (spot) used.push(spot.r); const pts = k.wpFrom != null ? `${Math.round(k.swing * 100)} points` : "", go = () => { hide(); seek?.(k.i + 1); }, c = k.wk ? C.wkt : C.ink;
    return <g key={k.i} className="turn" role="button" tabIndex={0} aria-label={`${k.desc}, ${k.team} ${k.score}, over ${k.ov}.${k.b}${pts && `, moved win chance ${pts}`}. Take the replay there`} onClick={(e) => { e.stopPropagation(); go(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }}
      onPointerMove={(e) => { e.stopPropagation(); show(e.clientX, e.clientY, <div><div className="tt-head">{k.team} {k.score}, {k.ov}.{k.b}</div>{k.desc}{pts && <div style={{ color: "var(--ink-3)", marginTop: 3 }}>Moved win chance {pts}</div>}</div>); }} onPointerLeave={hide}>
      {spot && <><line x1={x} y1={y} x2={spot.cx + (x - spot.cx) * .35} y2={spot.cy + (spot.cy < y ? 5 : -12)} stroke={c} opacity=".55" /><text className="tl" x={spot.cx} y={spot.cy} textAnchor="middle">{t}</text></>}
      <circle cx={x} cy={y} r="14" fill="transparent" /><circle cx={x} cy={y} r="9" fill={c} opacity=".2" /><circle cx={x} cy={y} r="5" fill={c} stroke={C.bg} strokeWidth="2" /></g>;
  })}</g>;
}

/** Win probability across the whole match: the side batting first on top, the chasing side below, the biggest swings named. */
export function WinCurve({ innings, codes, moments, pos, seek }: { innings: Innings[]; codes: [string, string]; moments: KeyMoment[]; pos: number; seek: (p: number) => void }) {
  const id = useId().replace(/:/g, ""), { show, hide } = useTip(), [ref, W] = useWidth(), H = W < 560 ? 290 : 360, [hover, setHover] = useState<number | null>(null), M = { t: 14, b: 28, l: 4, r: 4 };
  const { P, cuts } = useMemo(() => { const P: { d: Delivery; q: Innings; x: number }[] = [], cuts: number[] = []; for (const q of innings) { if (P.length) cuts.push(P.length); for (const d of q.deliveries) if (d.wp != null) P.push({ d, q, x: P.length }); } return { P, cuts }; }, [innings]);
  const xs = scaleLinear([0, Math.max(1, P.length - 1)], [M.l, W - M.r]), ys = scaleLinear([0, 1], [H - M.b, M.t]);
  const path = useMemo(() => { const l = line<(typeof P)[0]>().x((p) => xs(p.x)).y((p) => ys(p.d.wp!)).curve(curveMonotoneX), a = area<(typeof P)[0]>().x((p) => xs(p.x)).y0(ys(.5)).y1((p) => ys(p.d.wp!)).curve(curveMonotoneX); return [l(P) ?? "", a(P) ?? ""]; }, [P, W, H]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!P.length) return <p className="scout-note">We have no win probability for this match.</p>;
  const at = P.findIndex((p) => p.d.i === pos - 1), cur = at >= 0 ? P[at] : null, big = moments.slice(0, W < 560 ? 4 : 5).map((k) => ({ k, p: P.find((p) => p.d.i === k.i) })).filter((z) => z.p).map(({ k, p }) => ({ k, x: xs(p!.x), y: ys(p!.d.wp!) }));
  const near = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), i = Math.max(0, Math.min(P.length - 1, Math.round(xs.invert(e.clientX - r.left)))), { d, q } = P[i], w = d.wp!; setHover(i); show(e.clientX, e.clientY, <div><div className="tt-head">{q.label} {d.cr}/{d.cw}, {d.ov}.{d.b}</div>{describeBall(d)}<div style={{ color: "var(--ink-3)", marginTop: 3 }}>{w >= .5 ? codes[0] : codes[1]} {Math.round(Math.max(w, 1 - w) * 100)}%</div></div>); };
  const stops = <>{[0, .5, .5, 1].map((o, i) => <stop key={i} offset={o} stopColor={TEAM[i < 2 ? 0 : 1]} />)}</>;
  return <div ref={ref}><svg className="wincurve" width={W} height={H} style={{ display: "block", cursor: "crosshair", touchAction: "pan-y" }} role="group" aria-label={`Win probability through the match. ${big.length} turning points are marked.`} onPointerMove={near} onPointerLeave={() => { setHover(null); hide(); }} onClick={() => hover != null && seek(P[hover].d.i! + 1)}>
    <defs><linearGradient id={`l${id}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={ys(1)} y2={ys(0)}>{stops}</linearGradient><linearGradient id={`a${id}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={ys(1)} y2={ys(0)}><stop offset="0" stopColor={TEAM[0]} stopOpacity=".42" /><stop offset=".5" stopColor={TEAM[0]} stopOpacity=".02" /><stop offset=".5" stopColor={TEAM[1]} stopOpacity=".02" /><stop offset="1" stopColor={TEAM[1]} stopOpacity=".42" /></linearGradient></defs>
    {[.25, .75].map((t) => <line key={t} className="grid-line" x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} />)}<line x1={M.l} x2={W - M.r} y1={ys(.5)} y2={ys(.5)} stroke="var(--line-strong)" />
    {cuts.map((c) => <line key={c} x1={xs(c)} x2={xs(c)} y1={M.t} y2={H - M.b} stroke="var(--line-strong)" strokeDasharray="3 5" />)}
    <path className="wa" d={path[1]} fill={`url(#a${id})`} /><path d={path[0]} fill="none" stroke={`url(#l${id})`} strokeWidth="9" opacity=".14" strokeLinejoin="round" /><path className="draw" pathLength={1} d={path[0]} fill="none" stroke={`url(#l${id})`} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
    <text className="side" x={M.l + 8} y={ys(1) + 16} style={{ fill: TEAM[0] }}>{codes[0]} on top</text><text className="side" x={M.l + 8} y={ys(0) - 9} style={{ fill: TEAM[1] }}>{codes[1]} on top</text>
    {innings.map((q, i) => { const a = i ? cuts[i - 1] : 0, b = cuts[i] ?? P.length; return b > a && <text key={q.label} x={(xs(a) + xs(b - 1)) / 2} y={H - 8} textAnchor="middle">{q.label} batting</text>; })}
    {cur && at < P.length - 1 && <g pointerEvents="none"><line x1={xs(at)} x2={xs(at)} y1={M.t} y2={H - M.b} stroke={C.ink} strokeWidth="1.5" /><circle cx={xs(at)} cy={ys(cur.d.wp!)} r="6" fill={C.ink} /></g>}
    {hover != null && <circle cx={xs(hover)} cy={ys(P[hover].d.wp!)} r="6" fill="none" stroke={C.ink} strokeWidth="2" pointerEvents="none" />}
    <Turns list={big} W={W} top={M.t + 2} bottom={H - M.b - 2} seek={seek} />
  </svg></div>;
}
