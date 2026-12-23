import { scaleLinear } from "d3-scale";
import { C, useWidth } from "./common";
import { useTip } from "../components/Tooltip";

/** What a first innings usually looks like: the middle half of past innings as a band, the median as a line. */
export function ParBand({ lo, mid, hi }: { lo: number[]; mid: number[]; hi: number[] }) {
  const [ref, w] = useWidth(), { show, hide } = useTip(), H = 270, x = scaleLinear([0, mid.length], [34, w - 46]), y = scaleLinear([0, Math.max(...hi) * 1.08], [H - 24, 12]);
  const P = (a: number[]) => [0, ...a].map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`);
  return <div ref={ref}><svg width={w} height={H} style={{ display: "block" }} role="img" aria-label={`Typical first innings: ${mid.at(-1)} by the end, usually between ${lo.at(-1)} and ${hi.at(-1)}`} onPointerLeave={hide} onPointerMove={(e) => { const i = Math.max(0, Math.min(mid.length - 1, Math.round(x.invert(e.clientX - e.currentTarget.getBoundingClientRect().left)) - 1)); show(e.clientX, e.clientY, <div><div className="tt-head">After {i + 1} over{i ? "s" : ""}</div>{mid[i]} runs is typical, {lo[i]} to {hi[i]} is the middle half</div>); }}>
    {y.ticks(5).map((t) => <g key={t}><line className="grid-line" x1={34} x2={w - 46} y1={y(t)} y2={y(t)} /><text x={28} y={y(t) + 4} textAnchor="end">{t}</text></g>)}{x.ticks(w < 500 ? 4 : 8).filter((t) => t && Number.isInteger(t)).map((t) => <text key={t} x={x(t)} y={H - 6} textAnchor="middle">{t}</text>)}
    <path d={`M${P(hi).join("L")}L${P(lo).reverse().join("L")}Z`} fill={C.six} opacity=".16" /><path className="draw" pathLength={1} d={`M${P(mid).join("L")}`} fill="none" stroke={C.six} strokeWidth="2.6" />
    {([[hi, C.run], [mid, C.six], [lo, C.run]] as const).map(([a, c], i) => (i === 1 || Math.abs(y(a.at(-1)!) - y(mid.at(-1)!)) > 13) && <text key={i} x={x(mid.length) + 6} y={y(a.at(-1)!) + (i === 0 ? 0 : i === 2 ? 9 : 4)} style={{ fill: c }}>{a.at(-1)}</text>)}</svg></div>;
}
/** Every first-innings total, and whether it was enough. */
export function Totals({ tot }: { tot: [number, 0 | 1][] }) {
  const [ref, w] = useWidth(), { show, hide } = useTip(), v = tot.map((t) => t[0]), x = scaleLinear([Math.min(...v) - 8, Math.max(...v) + 8], [14, w - 14]), seen: Record<number, number> = {};
  return <div ref={ref}><svg width={w} height={112} style={{ display: "block" }} role="img" aria-label={`First-innings totals: ${tot.filter((t) => t[1]).length} of ${tot.length} were won by the side batting first`}><line x1={8} x2={w - 8} y1={84} y2={84} stroke={C.dot} />{x.ticks(6).map((t) => <text key={t} x={x(t)} y={104} textAnchor="middle">{t}</text>)}
    {tot.map(([r, won], i) => { const b = Math.round(x(r) / 13), k = (seen[b] = (seen[b] ?? 0) + 1); return k < 6 && <circle key={i} cx={x(r)} cy={84 - k * 13} r="5.5" fill={won ? C.six : "none"} stroke={won ? C.bg : C.wkt} strokeWidth="2" onPointerMove={(e) => show(e.clientX, e.clientY, `${r}: ${won ? "won" : "not won"} batting first`)} onPointerLeave={hide} />; })}</svg>
    <div className="legend"><span><i style={{ background: C.six }} />Won batting first</span><span><i style={{ border: `2px solid ${C.wkt}` }} />Didn't win</span></div></div>;
}
