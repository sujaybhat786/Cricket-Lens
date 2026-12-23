import { useMemo } from "react";
import { scaleLinear } from "d3-scale";
import type { Delivery, Innings } from "../data/types";
import { byOver } from "../data/analytics";
import { useFmt } from "../data/format";
import { C, TEAM, useWidth } from "./common";
import { useTip } from "../components/Tooltip";
import { useStore } from "../state/store";

/** Runs per over, wickets on top, phases behind. Long innings get a row each. */
export function Manhattan({ balls, innings }: { balls: Delivery[][]; innings: Innings[] }) {
  const [ref, W] = useWidth(), fmt = useFmt(), overs = useMemo(() => balls.map(byOver), [balls]);
  const rows = fmt.key === "Test" || (W < 560 && fmt.key === "ODI") ? overs.map((_, i) => [i]) : [overs.map((_, i) => i)], n = Math.max(fmt.key === "Test" ? 30 : fmt.overs, ...overs.flat().map((o) => o.over + 1));
  return <div ref={ref}>{rows.map((r) => <Row key={r.join()} W={W} H={rows.length > 1 ? 170 : 280} n={n} idx={r} overs={overs} innings={innings} solo={rows.length > 1} />)}</div>;
}
function Row({ W, H, n, idx, overs, innings, solo }: { W: number; H: number; n: number; idx: number[]; overs: ReturnType<typeof byOver>[]; innings: Innings[]; solo: boolean }) {
  const { show, hide } = useTip(), openDrawer = useStore((s) => s.openDrawer), f = useFmt(), M = { t: 26, r: 6, b: 22, l: 26 }, gw = (W - M.l - M.r) / n, pad = Math.min(6, gw * .22), bw = (gw - pad) / idx.length;
  const ys = scaleLinear([0, Math.max(8, ...overs.flat().map((o) => o.runs)) * 1.18], [H - M.b, M.t]), edges = [0, ...f.cuts, n].filter((x) => x <= n);
  return <svg width={W} height={H} style={{ display: "block" }} role="img" aria-label={`Runs per over, ${idx.map((i) => innings[i].label).join(" and ")}`}>
    <defs>{TEAM.map((c, i) => <linearGradient key={i} id={`bar${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} /><stop offset="1" stopColor={c} stopOpacity=".28" /></linearGradient>)}</defs>
    {edges.slice(0, -1).map((a, i) => { const w = (edges[i + 1] - a) * gw; return <g key={a}>{i !== 1 && <rect x={M.l + a * gw} y={M.t - 8} width={Math.max(0, w)} height={H - M.t - M.b + 8} fill="rgba(0,255,136,.035)" />}{w > 78 && <text x={M.l + a * gw + w / 2} y={12} textAnchor="middle">{f.names[i]}</text>}</g>; })}
    {ys.ticks(solo ? 2 : 4).map((t) => <g key={t}><line className="grid-line" x1={M.l} x2={W - M.r} y1={ys(t)} y2={ys(t)} /><text x={M.l - 6} y={ys(t) + 4} textAnchor="end">{t}</text></g>)}
    {idx.map((i, k) => overs[i].map((o) => { const x = M.l + o.over * gw + pad / 2 + k * bw, y = ys(o.runs); return <g key={`${i}-${o.over}`} className="bar3" style={{ animationDelay: `${(o.over / n) * .7}s`, transformOrigin: `0 ${H - M.b}px` }}
      onPointerMove={(e) => show(e.clientX, e.clientY, <div><div className="tt-head">{innings[i].label} · over {o.over + 1}</div>{o.runs} runs{o.wickets ? `, ${o.wickets} wicket${o.wickets > 1 ? "s" : ""}` : ""} · {o.balls[0]?.bwl}</div>)} onPointerLeave={hide} onClick={() => openDrawer({ title: `${innings[i].label}, over ${o.over + 1}`, balls: o.balls })}>
      <rect x={x} y={M.t} width={bw} height={H - M.t - M.b} fill="transparent" /><rect x={x} y={y} width={Math.max(1, bw - 1)} height={Math.max(2, H - M.b - y)} rx={Math.min(3, bw / 3)} fill={`url(#bar${innings[i].t})`} /><rect x={x} y={y} width={Math.max(1, bw - 1)} height="2" fill={C.ink} opacity=".7" />
      {Array.from({ length: o.wickets }, (_, w) => <circle key={w} cx={x + bw / 2} cy={y - 8 - w * 9} r={Math.min(4, Math.max(2.6, bw / 2))} fill={C.wkt} />)}</g>; }))}
    {Array.from({ length: n }, (_, i) => i + 1).filter((o) => o === 1 || o % (n > 60 ? 20 : n > 25 ? 10 : 5) === 0).map((o) => <text key={o} x={M.l + (o - .5) * gw} y={H - 6} textAnchor="middle">{o}</text>)}
    {idx.map((i, k) => <g key={i} transform={`translate(${W - M.r - (idx.length - k) * 58},${M.t + 2})`}><rect y="-8" width="10" height="10" rx="2" fill={TEAM[innings[i].t]} /><text x="15" y="1">{solo ? innings[i].label : innings[i].code}</text></g>)}
  </svg>;
}
