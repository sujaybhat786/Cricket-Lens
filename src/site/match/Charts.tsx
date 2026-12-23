import { useEffect, useMemo, useRef, useState } from "react";
import { kits } from "../teams";
import { NOT_BOWLER, overs, short, type Match } from "../data";

/** Charts are drawn at their real pixel width, so labels stay readable in any column. */
function useWidth() {
  const ref = useRef<SVGSVGElement>(null), [W, set] = useState(640);
  useEffect(() => { const e = ref.current!.parentElement!, o = new ResizeObserver(() => set(Math.max(280, Math.round(e.clientWidth)))); o.observe(e); return () => o.disconnect(); }, []);
  return [ref, W] as const;
}
type Props = { m: Match; pos: number; light: "day" | "night"; seek: (p: number) => void };
const line = (p: [number, number][]) => p.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
const ticks = (max: number, n = 4) => { const s = [10, 20, 25, 50, 100, 150, 200].find((x) => max / x <= n + 1) ?? 250; return Array.from({ length: Math.floor(max / s) + 1 }, (_, i) => i * s); };

/** The seam's path through the whole match: win probability, or the lead in a Test. */
export function SeamChart({ m, pos, light, seek }: Props) {
  const [ref, W] = useWidth(), H = Math.round(Math.max(220, Math.min(340, W * .42))), k = kits(m.teams[0].c, m.teams[1].c), N = m.all.length, test = !m.prob;
  const pts = useMemo(() => {
    const step = Math.max(1, Math.floor(N / 500)), out: [number, number][] = []; let base = 0, inn = 0;
    m.all.forEach((b, i) => {
      if (b.inn !== inn) { const q = m.I[inn]; base += (q.t ? -1 : 1) * (q.balls.at(-1)?.tot ?? 0); inn = b.inn; }
      if (i % step === 0 || i === N - 1) { const v = test ? base + (m.I[inn].t ? -1 : 1) * b.tot : m.I[inn].p?.[i - m.I[inn].start]; if (v !== undefined) out.push([i, v]); }
    });
    return out;
  }, [m, N, test]);
  const vs = pts.map((p) => p[1]), hi = test ? Math.max(60, ...vs) * 1.1 : 100, lo = test ? Math.min(-60, Math.min(...vs) * 1.1) : 0, x = (i: number) => (i / N) * W, y = (v: number) => 4 + ((hi - v) / (hi - lo)) * (H - 8), mid = y(test ? 0 : 50);
  const P = pts.map(([i, v]): [number, number] => [x(i), y(v)]), area = `${line(P)}L${P.at(-1)![0]} ${mid}L0 ${mid}Z`, cur = pts.reduce((a, p) => (Math.abs(p[0] - pos) < Math.abs(a[0] - pos) ? p : a));
  return (
    <svg ref={ref} className="chart" viewBox={`0 0 ${W} ${H + 26}`} style={{ cursor: "pointer" }} role="img" aria-label={test ? "Run lead through the match" : "Win probability through the match"}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek(Math.max(1, Math.round(((e.clientX - r.left) / r.width) * N))); }}>
      <defs><clipPath id="up"><rect width={W} height={mid} /></clipPath><clipPath id="dn"><rect y={mid} width={W} height={H - mid} /></clipPath></defs>
      <path d={area} fill={k[0][light]} clipPath="url(#up)" /><path d={area} fill={k[1][light]} clipPath="url(#dn)" />
      <line className="gl" x2={W} y1={mid} y2={mid} style={{ stroke: "var(--ink)" }} />{test && ticks(Math.max(hi, -lo), 3).slice(1).flatMap((t) => [t, -t]).filter((t) => t < hi && t > lo).map((t) => <g key={t}><line className="gl" x2={W} y1={y(t)} y2={y(t)} /><text x={W - 6} y={y(t) - 5} textAnchor="end">{t > 0 ? m.teams[0].c : m.teams[1].c} +{Math.abs(t)}</text></g>)}
      {m.I.slice(1).filter((q) => !q.so).map((q) => <line key={q.start} className="gl" x1={x(q.start)} x2={x(q.start)} y2={H} strokeDasharray="4 5" />)}
      {m.I.filter((q) => !q.so).map((q) => <text key={q.start} x={x(q.start) + 4} y={H + 19}>{m.teams[q.t].c} bat</text>)}
      {!test && <><text x={W - 6} y={18} textAnchor="end" style={{ fill: "var(--ink)", fontWeight: 650 }}>{m.teams[0].c} favourites</text><text x={W - 6} y={H - 8} textAnchor="end" style={{ fill: "var(--ink)", fontWeight: 650 }}>{m.teams[1].c} favourites</text></>}
      <line x1={x(cur[0])} x2={x(cur[0])} y2={H} stroke="var(--ink)" strokeWidth="2" /><circle cx={x(cur[0])} cy={y(cur[1])} r="6" fill="var(--ground)" stroke="var(--ink)" strokeWidth="3" />
    </svg>
  );
}

export function Worm({ m, pos, light }: Props) {
  const [ref, W] = useWidth(), H = Math.round(Math.max(240, Math.min(360, W * .55))), k = kits(m.teams[0].c, m.teams[1].c), I = m.I.filter((q) => !q.so), mo = Math.max(...I.map((q) => Math.ceil(q.balls.at(-1)!.n / 6)), m.type === "ODI" ? 50 : m.type === "Test" ? 10 : 20), mr = Math.max(...I.map((q) => q.balls.at(-1)!.tot)) * 1.06, x = (n: number) => 38 + (n / 6 / mo) * (W - 104), y = (r: number) => H - (r / mr) * (H - 12);
  // End labels: nudge any that would land on another one.
  const ends = I.map((q) => ({ x: x(q.balls.at(-1)!.n), y: y(q.balls.at(-1)!.tot) + 4 })), lab: number[] = [];
  ends.forEach((e, i) => { let Y = e.y; for (let n = 0; n < 6; n++) { const hit = ends.slice(0, i).findIndex((o, j) => Math.abs(o.x - e.x) < 74 && Math.abs(lab[j] - Y) < 15); if (hit < 0) break; Y = lab[hit] + 16; } lab.push(Y); });
  return (
    <svg ref={ref} className="chart" viewBox={`0 0 ${W} ${H + 28}`} role="img" aria-label="Runs by over for each innings">
      {ticks(mr).map((t) => <g key={t}><line className="gl" x1={38} x2={W - 66} y1={y(t)} y2={y(t)} /><text x={30} y={y(t) + 4} textAnchor="end">{t}</text></g>)}
      {ticks(mo, 5).filter(Boolean).map((t) => <text key={t} x={x(t * 6)} y={H + 21} textAnchor="middle">{t}</text>)}
      {I.map((q, i) => { const c = k[q.t][light], B = q.balls, L = B.at(-1)!, now = B.filter((b) => b.i < pos); const P = (z: typeof B): [number, number][] => [[x(0), y(0)], ...z.map((b): [number, number] => [x(b.n), y(b.tot)])];
        return <g key={i}><path d={line(P(B))} fill="none" stroke={c} strokeOpacity=".28" strokeWidth="2.5" /><path d={line(P(now))} fill="none" stroke={c} strokeWidth="3" strokeLinejoin="round" strokeDasharray={i > 1 ? "9 5" : undefined} />
          {now.filter((b) => b.wk.some((w) => w[1] !== "retired hurt")).map((b) => <circle key={b.i} cx={x(b.n)} cy={y(b.tot)} r="5" fill="var(--wkt)" stroke="var(--ground)" strokeWidth="2" />)}
          <text x={x(L.n) + 8} y={lab[i]} style={{ fill: "var(--ink)", fontWeight: 650 }}>{m.teams[q.t].c} {L.tot}</text></g>; })}
    </svg>
  );
}

export function Stands({ m, light }: Props) {
  const k = kits(m.teams[0].c, m.teams[1].c);
  const S = useMemo(() => {
    const out: { a: number; b: number; ra: number; rb: number; r: number; n: number; t: 0 | 1; w: number; inn: number }[] = [];
    m.I.forEach((q, inn) => { let c: (typeof out)[0] | null = null, w = 1; if (!q.so) for (const x of q.balls) { if (!c || !((c.a === x.s && c.b === x.ns) || (c.a === x.ns && c.b === x.s))) out.push((c = { a: x.s, b: x.ns, ra: 0, rb: 0, r: 0, n: 0, t: q.t, w, inn })); c.r += x.r + x.x; if (x.e !== "w") c.n++; if (x.s === c.a) c.ra += x.r; else c.rb += x.r; if (x.wk.some((z) => z[1] !== "retired hurt")) { w = x.w + 1; c = null; } } });
    return out.sort((a, b) => b.r - a.r).slice(0, 8);
  }, [m]);
  const M = S[0]?.r || 1;
  return <div>{S.map((s, i) => <div key={i} style={{ padding: "9px 0", borderTop: "1px solid var(--line)" }}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 15.5 }}><span>{short(m.pl[s.a].n)} <span className="mute">{s.ra}</span>, {short(m.pl[s.b].n)} <span className="mute">{s.rb}</span></span><span className="nw"><b>{s.r}</b> <span className="mute">({s.n})</span></span></div><div style={{ height: 10, marginTop: 6, width: `${(s.r / M) * 100}%`, background: k[s.t][light] }} /></div>)}</div>;
}

const PH: Record<string, [string, number, number][]> = { ODI: [["Overs 1–10", 0, 10], ["Overs 11–40", 10, 40], ["Overs 41–50", 40, 50]], T20: [["Overs 1–6", 0, 6], ["Overs 7–15", 6, 15], ["Overs 16–20", 15, 20]] };
export function Phases({ m, light }: Props) {
  const k = kits(m.teams[0].c, m.teams[1].c), I = m.I.filter((q) => !q.so), P = PH[m.type === "ODI" ? "ODI" : "T20"];
  const R = P.map(([l, a, b]) => ({ l, v: I.map((q) => { const B = q.balls.filter((x) => x.ov >= a && x.ov < b), n = B.filter((x) => x.legal).length, r = B.reduce((s, x) => s + x.r + x.x, 0); return n ? { r, n, w: B.reduce((s, x) => s + x.wk.filter((w) => w[1] !== "retired hurt").length, 0), rr: (r / n) * 6 } : null; }) }));
  const M = Math.max(...R.flatMap((r) => r.v.map((v) => v?.rr ?? 0)));
  return <div>{R.map((r) => <div key={r.l} style={{ padding: "11px 0", borderTop: "1px solid var(--line)" }}><div className="mute" style={{ fontSize: 14.5, marginBottom: 5 }}>{r.l}</div>{r.v.map((v, i) => v && <div key={i} style={{ display: "grid", gridTemplateColumns: "44px 1fr auto", gap: 10, alignItems: "center", padding: "3px 0" }}><b>{m.teams[I[i].t].c}</b><div style={{ height: 16, width: `${(v.rr / M) * 100}%`, background: k[I[i].t][light] }} /><span className="nw"><b>{v.r}/{v.w}</b> <span className="mute">{v.rr.toFixed(1)} an over</span></span></div>)}</div>)}</div>;
}

/** How each batter made their runs, as a stacked bar of ones, twos, fours and sixes. */
export function RunMix({ m, inn }: { m: Match; inn: number }) {
  const R = useMemo(() => { const M = new Map<number, number[]>(); for (const b of m.I[inn].balls) { const a = M.get(b.s) ?? [0, 0, 0, 0, 0]; M.set(b.s, a); if (b.e !== "w") a[4]++; if (b.six) a[3] += 6; else if (b.four) a[2] += 4; else if (b.r === 1) a[0]++; else a[1] += b.r; } return [...M].map(([p, a]) => ({ p, a, r: a[0] + a[1] + a[2] + a[3] })).filter((x) => x.r >= 10).sort((a, b) => b.r - a.r).slice(0, 7); }, [m, inn]);
  const M = R[0]?.r || 1, C = ["var(--mute)", "color-mix(in oklab, var(--mute) 55%, var(--ground))", "var(--four)", "var(--six)"];
  return <div><div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 14.5 }} className="mute">{["Ones", "Twos and threes", "Fours", "Sixes"].map((l, i) => <span key={l}><i className="sw" style={{ background: C[i] }} />{l}</span>)}</div>
    {R.map((x) => <div key={x.p} style={{ padding: "9px 0" }}><div style={{ display: "flex", justifyContent: "space-between", fontSize: 15.5 }}><span>{m.pl[x.p].n}</span><span><b>{x.r}</b> <span className="mute">({x.a[4]})</span></span></div><div style={{ display: "flex", gap: 2, height: 16, marginTop: 5, width: `${(x.r / M) * 100}%` }}>{x.a.slice(0, 4).map((v, i) => v > 0 && <i key={i} style={{ flex: v, background: C[i] }} title={`${v} runs`} />)}</div></div>)}</div>;
}

/** Batter against bowler for one innings. */
export function Duels({ m, inn }: { m: Match; inn: number }) {
  const [hot, setHot] = useState<string | null>(null);
  const D = useMemo(() => { const bat: number[] = [], bowl: number[] = [], C = new Map<string, [number, number, number]>(); for (const b of m.I[inn].balls) { if (!bat.includes(b.s)) bat.push(b.s); if (!bowl.includes(b.bw)) bowl.push(b.bw); const k = `${b.s}.${b.bw}`, c = C.get(k) ?? [0, 0, 0]; C.set(k, c); c[0] += b.r; if (b.e !== "w") c[1]++; c[2] += b.wk.filter((w) => !NOT_BOWLER.includes(w[1])).length; } return { bat, bowl, C }; }, [m, inn]);
  const M = Math.max(...[...D.C.values()].map((c) => c[1]));
  return <div className="scroll"><table className="t" style={{ minWidth: 100 + D.bowl.length * 74 }}><thead><tr><th scope="col">Runs (balls)</th>{D.bowl.map((b) => <th key={b} scope="col">{short(m.pl[b].n)}</th>)}</tr></thead><tbody>{D.bat.map((a) => <tr key={a}><th scope="row" style={{ borderTop: "1px solid var(--line)", color: "var(--ink)" }}>{short(m.pl[a].n)}</th>{D.bowl.map((b) => { const k = `${a}.${b}`, c = D.C.get(k); return <td key={b} onPointerEnter={() => setHot(k)} onPointerLeave={() => setHot(null)} style={c ? { background: `color-mix(in oklab, var(--${c[2] ? "wkt" : "four"}) ${7 + (c[1] / M) * 17}%, transparent)`, outline: hot === k ? "2px solid var(--ink)" : undefined } : undefined}>{c ? <><b>{c[0]}</b> ({c[1]}){c[2] ? " W" : ""}</> : ""}</td>; })}</tr>)}</tbody></table></div>;
}
export { overs };
