import { memo, useMemo, useState } from "react";
import type { Delivery, LabMatch } from "../../data/types";
import { howOut, overs, score, type Match } from "../data";
import { A } from "../router";
import { cardAt, type Replay } from "./replay";
import { useTip } from "../../components/Tooltip";
import { useStore } from "../../state/store";
import { WagonWheel } from "../../viz/WagonWheel";
import { PitchMap } from "../../viz/PitchMap";
import { byOver } from "../../data/analytics";
import { C, TEAM, describeBall, useWidth } from "../../viz/common";

const W = 1000, EX: Record<string, string> = { w: "wides", n: "no-balls", b: "byes", l: "leg byes", p: "penalty" };
type Seen = { d: Delivery; j: number };

/** One player's balls on the innings' own time axis. Height is runs; colour repeats it. */
const Code = memo(function Code({ L, n, from, to, color, wk, label }: { L: Seen[]; n: number; from: number; to: number; color: string; wk: number[]; label: string }) {
  const { show, hide } = useTip(), H = 34, x = (j: number) => (j / n) * W, w = Math.max(1.6, Math.min(7, (W / n) * .8)), P: Record<string, string> = {};
  for (const { d, j } of L) { const k = d.bd === 6 ? C.six : d.bd === 4 ? C.four : d.rt ? C.run : "#3a4a42", h = d.bd === 6 ? 30 : d.bd === 4 ? 22 : d.rt ? 9 + Math.min(3, d.rt) * 2 : 4; P[k] = (P[k] ?? "") + `M${x(j).toFixed(1)} ${H - 2}v-${h}h${w.toFixed(1)}v${h}z`; }
  return <svg className="code" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label} onPointerLeave={hide} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), j = ((e.clientX - r.left) / r.width) * n; let b: Seen | null = null; for (const z of L) if (!b || Math.abs(z.j - j) < Math.abs(b.j - j)) b = z; if (b) show(e.clientX, e.clientY, <div><div className="tt-head">{b.d.ov}.{b.d.b}, {b.d.cr}/{b.d.cw}</div>{describeBall(b.d)}</div>); }}>
    <rect x={x(from)} y="1" width={Math.max(3, x(to - from))} height={H - 2} rx="4" fill={color} opacity=".1" /><rect x={x(from)} y={H - 2} width={Math.max(3, x(to - from))} height="2" fill={color} opacity=".7" />
    {Object.entries(P).map(([k, d]) => <path key={k} d={d} fill={k} />)}{wk.map((j) => <path key={j} d={`M${x(j).toFixed(1)} 0v${H}h${Math.max(4, w).toFixed(1)}v-${H}z`} fill={C.wkt} />)}</svg>;
});

/** The climb of the innings, with every wicket pinned to it. */
function Climb({ balls, fow, color, seek }: { balls: Delivery[]; fow: { name: string; r: number; w: number; j: number; ov: string; i: number }[]; color: string; seek: (p: number) => void }) {
  const [ref, w] = useWidth(), H = 190, top = Math.max(20, balls.at(-1)?.cr ?? 0) * 1.12, x = (j: number) => 8 + (j / Math.max(1, balls.length - 1)) * (w - 16), y = (r: number) => H - 24 - (r / top) * (H - 62);
  const d = balls.map((b, j) => `${j ? "L" : "M"}${x(j).toFixed(1)} ${y(b.cr).toFixed(1)}`).join("");
  const lift: number[] = []; fow.forEach((f, k) => { let up = 0; for (let q = k - 1; q >= 0 && x(f.j) - x(fow[q].j) < 48; q--) up = Math.max(up, lift[q] + 1 - Math.floor(Math.abs(y(f.r) - y(fow[q].r)) / 14)); lift.push(Math.max(0, up)); });
  return <div ref={ref}><svg width={w} height={H} style={{ display: "block" }} role="img" aria-label={`Fall of wickets: ${fow.map((f) => `${f.w} for ${f.r}, ${f.name}`).join("; ") || "none"}`}><defs><linearGradient id={`cl${color.slice(1)}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".34" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
    <path d={`${d}L${x(balls.length - 1)} ${H - 24}L8 ${H - 24}Z`} fill={`url(#cl${color.slice(1)})`} /><path className="draw" pathLength={1} d={d} fill="none" stroke={color} strokeWidth="2.4" />
    {fow.map((f, k) => <g key={f.w} style={{ cursor: "pointer" }} onClick={() => seek(f.i + 1)}><rect x={x(f.j) - 9} y="0" width="18" height={H} fill="transparent" /><line x1={x(f.j)} x2={x(f.j)} y1={y(f.r)} y2={H - 24} stroke={C.wkt} strokeDasharray="2 3" /><circle cx={x(f.j)} cy={y(f.r)} r="5" fill={C.wkt} stroke={C.bg} strokeWidth="2" />{lift[k] < 4 && <text x={x(f.j)} y={Math.max(11, y(f.r) - 11 - lift[k] * 14)} textAnchor={x(f.j) > w - 40 ? "end" : x(f.j) < 30 ? "start" : "middle"} style={{ fill: C.ink }}>{f.r}/{f.w}</text>}</g>)}
    <text x="8" y={H - 6}>0</text><text x={w - 8} y={H - 6} textAnchor="end">{balls.at(-1) ? `${balls.at(-1)!.ov + 1} overs` : ""}</text></svg></div>;
}

/** Where the runs came from, as one bar. */
function Recipe({ balls }: { balls: Delivery[] }) {
  const { show, hide } = useTip(), tot = balls.reduce((s, d) => s + d.rt, 0) || 1, on = (f: (d: Delivery) => boolean) => balls.filter(f).reduce((s, d) => s + d.rb, 0);
  const R: [string, number, string][] = [["Sixes", on((d) => d.bd === 6), C.six], ["Fours", on((d) => d.bd === 4), C.four], ["Run between the wickets", on((d) => !d.bd), C.run], ["Extras", balls.reduce((s, d) => s + d.re, 0), C.gold]];
  return <div><div className="recipe" role="img" aria-label={R.map(([l, v]) => `${l} ${v}`).join(", ")}>{R.map(([l, v, c]) => v > 0 && <i key={l} style={{ flexGrow: v, background: c }} onPointerMove={(e) => show(e.clientX, e.clientY, `${l}: ${v} runs, ${Math.round((100 * v) / tot)}%`)} onPointerLeave={hide} />)}</div><div className="legend" style={{ justifyContent: "flex-start" }}>{R.map(([l, v, c]) => <span key={l}><i style={{ background: c }} />{l} <b>{v}</b></span>)}</div></div>;
}

function Split({ rows, head }: { rows: [string, number, number, number][]; head: string }) {
  return <table className="data-table"><thead><tr><th>{head}</th><th>Runs</th><th>Balls</th><th>Out</th></tr></thead><tbody>{rows.map(([n, r, b, o]) => <tr key={n}><td>{n}</td><td><b>{r}</b></td><td>{b}</td><td style={{ color: o ? "var(--wicket)" : undefined }}>{o || "–"}</td></tr>)}</tbody></table>;
}
const group = (L: Seen[], k: "bat" | "bwl") => { const G = new Map<string, [string, number, number, number]>(); for (const { d } of L) { const g = G.get(d[k]) ?? [d[k], 0, 0, 0]; g[1] += k === "bwl" ? d.rb : d.conc; if (d.ek !== "wides") g[2]++; if (d.wk && (k === "bat" || d.wk.out === d.bat) && d.wk.kind !== "run out" && d.wk.kind !== "retired hurt") g[3]++; G.set(d[k], g); } return [...G.values()].sort((a, b) => b[2] - a[2]); };

export function Scorecard({ m, lab, r }: { m: Match; lab: LabMatch; r: Replay }) {
  const pos = r.intro ? r.N : r.pos, rewound = pos < r.N, last = m.I.length - 1, [pick, setPick] = useState(0), [open, setOpen] = useState<string | null>(null), inn = Math.min(pick, last), I = m.I[inn], q = lab.innings[inn], openDrawer = useStore((s) => s.openDrawer);
  const upto = Math.max(0, Math.min(I.balls.length, pos - I.start)), S = useMemo(() => cardAt(m, inn, pos), [m, inn, pos]), balls = useMemo(() => q.deliveries.slice(0, upto), [q, upto]), L = I.balls[upto - 1], n = I.balls.length, live = rewound && upto > 0 && upto < n, color = TEAM[I.t];
  const by = useMemo(() => { const bat = new Map<number, Seen[]>(), bowl = new Map<number, Seen[]>(), at = new Map<number, [number, number]>(); balls.forEach((d, j) => { const b = I.balls[j]; (bat.get(b.s) ?? bat.set(b.s, []).get(b.s)!).push({ d, j }); (bowl.get(b.bw) ?? bowl.set(b.bw, []).get(b.bw)!).push({ d, j }); for (const p of [b.s, b.ns]) { const z = at.get(p); if (z) z[1] = j + 1; else at.set(p, [j, j + 1]); } }); return { bat, bowl, at }; }, [balls, I]);
  const ex = Object.entries(S.ex).filter((x) => x[1]), sum = ex.reduce((s, x) => s + x[1], 0), dnb = m.pl.filter((p, j) => p.t === I.t && !S.bat.some((b) => b.p === j));
  const fow = S.fow.map((f) => ({ name: m.pl[f.p].n, r: f.r, w: f.w, j: f.at.i - I.start, ov: `${f.at.ov}.${f.at.b}`, i: f.at.i })), topBat = Math.max(1, ...S.bat.map((b) => b.r));
  const tog = (k: string) => setOpen(open === k ? null : k), Arrow = ({ k, l }: { k: string; l: string }) => <button className="arrow" aria-expanded={open === k} aria-label={`${open === k ? "Hide" : "Show"} ${l} in detail`} onClick={(e) => { e.stopPropagation(); tog(k); }}><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" /></svg></button>;
  return <section aria-label="Scorecard">
    <div className="inns" role="group" aria-label="Innings">{m.I.map((z, i) => { const U = Math.max(0, Math.min(z.balls.length, pos - z.start)), e = z.balls[U - 1]; return <button key={i} aria-pressed={i === inn} style={{ "--t": TEAM[z.t] } as React.CSSProperties} onClick={() => { setPick(i); setOpen(null); }}><span>{lab.innings[i].label}</span><b className="d">{e ? score(e.tot, e.w, z.dec && U === z.balls.length) : "–"}</b><small>{e ? `${overs(e.n)} overs` : "Yet to bat"}</small></button>; })}</div>
    {rewound && <p className="scout-note" style={{ marginBottom: 18 }}>This is the card as it stood at ball {pos} of {r.N}. <button className="chip" onClick={() => r.seek(r.N)}>Show the final card</button></p>}
    {!L ? <p className="scout-note">This innings hadn't started at that point in the match.</p> : <>
      <div className="panel sc-head"><div><h2>{q.team}{I.so ? ", Super Over" : lab.fmt.key === "Test" ? [", first innings", ", second innings"][q.nth] : ""}</h2><p className="d total" style={{ color }}>{score(L.tot, L.w, I.dec && !live)}</p><p className="mono hint">{overs(L.n)} overs, {((L.tot / Math.max(1, L.n)) * 6).toFixed(2)} an over{ex.length > 0 && `. Extras ${sum}: ${ex.map(([k, v]) => `${v} ${EX[k]}`).join(", ")}`}</p><Recipe balls={balls} /></div>
        <div><h3 className="mini">Fall of wickets</h3><Climb balls={balls} fow={fow} color={color} seek={r.seek} /></div></div>
      <div className="panel" style={{ marginTop: 18 }}><div className="panel-title"><h3>Batting</h3></div><p className="panel-sub">The strip runs from the first ball of the innings to the last. It shows when each batter was in, and every ball they faced. Open a row for the wagon wheel.</p>
        <table className="sc"><thead><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th><th className="ax"><span>1</span><span>Innings, ball by ball</span><span>{overs(I.balls.at(-1)!.n)}</span></th></tr></thead>
          {S.bat.map((b) => { const k = `b${b.p}`, Z = by.bat.get(b.p) ?? [], at = by.at.get(b.p) ?? [0, 1], in_ = live && !b.out; return <tbody key={k} className={open === k ? "open" : ""}><tr onClick={() => tog(k)}><td><i className="fill" style={{ width: `${(b.r / topBat) * 100}%`, background: color }} /><Arrow k={k} l={m.pl[b.p].n} /><div><A to={`/player/${m.pl[b.p].i}`} onClickCapture={(e) => e.stopPropagation()}><b>{m.pl[b.p].n}</b></A><small className={in_ ? "in" : ""}>{in_ ? "batting" : howOut(m, b)}</small></div></td><td><b className="d">{b.r}</b></td><td>{b.b}</td><td>{b.f}</td><td>{b.s}</td><td>{b.b ? ((b.r / b.b) * 100).toFixed(0) : "–"}</td><td className="ax"><Code L={Z} n={n} from={at[0]} to={at[1]} color={color} wk={b.out && b.at ? [b.at.i - I.start] : []} label={`${m.pl[b.p].n}: ${b.r} off ${b.b}, ${b.f} fours, ${b.s} sixes`} /></td></tr>
            {open === k && <tr className="more"><td colSpan={7}><div className="grid grid-3"><div style={{ gridColumn: "span 1" }}><WagonWheel compact balls={Z.map((z) => z.d)} title={m.pl[b.p].n} batHand={m.pl[b.p].h ?? "R"} /><p className="hint" style={{ textAlign: "center" }}><span className="badge badge-modeled">Modelled directions, real runs</span></p></div><div><h4 className="mini">Scoring</h4><Mix L={Z} /><button className="chip" style={{ marginTop: 14 }} onClick={() => openDrawer({ title: `${m.pl[b.p].n}, every ball`, balls: Z.map((z) => z.d) })}>Every ball</button></div><div><h4 className="mini">Against each bowler</h4><Split head="Bowler" rows={group(Z, "bwl")} /></div></div></td></tr>}</tbody>; })}
        </table>
        {dnb.length > 0 && <p className="hint" style={{ marginTop: 14 }}>{live ? "Still to bat" : "Did not bat"}: {dnb.map((p, i) => <span key={p.i}>{i > 0 && ", "}<A to={`/player/${p.i}`}>{p.n}</A></span>)}</p>}
      </div>
      <div className="panel" style={{ marginTop: 18 }}><div className="panel-title"><h3>Bowling</h3></div><p className="panel-sub">The same strip, by bowler. Gaps are time out of the attack. Open a row for the pitch map.</p>
        <table className="sc"><thead><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th><th className="ax"><span>1</span><span>Innings, ball by ball</span><span>{overs(I.balls.at(-1)!.n)}</span></th></tr></thead>
          {S.bowl.map((b) => { const k = `w${b.p}`, Z = by.bowl.get(b.p) ?? []; return <tbody key={k} className={open === k ? "open" : ""}><tr onClick={() => tog(k)}><td><i className="fill" style={{ width: `${(b.w / Math.max(1, ...S.bowl.map((x) => x.w))) * 100}%`, background: C.wkt }} /><Arrow k={k} l={m.pl[b.p].n} /><div><A to={`/player/${m.pl[b.p].i}`} onClickCapture={(e) => e.stopPropagation()}><b>{m.pl[b.p].n}</b></A><small>{b.d} dot balls</small></div></td><td>{overs(b.n)}</td><td>{b.m}</td><td>{b.r}</td><td><b className="d">{b.w}</b></td><td>{b.n ? ((b.r / b.n) * 6).toFixed(b.n > 120 ? 2 : 1) : "–"}</td><td className="ax"><Code L={Z} n={n} from={Z[0].j} to={Z.at(-1)!.j + 1} color={TEAM[1 - I.t]} wk={Z.filter((z) => z.d.wk && !["run out", "retired hurt", "retired not out", "retired out", "obstructing the field"].includes(z.d.wk.kind)).map((z) => z.j)} label={`${m.pl[b.p].n}: ${b.w} for ${b.r} in ${overs(b.n)} overs`} /></td></tr>
            {open === k && <tr className="more"><td colSpan={7}><div className="grid grid-3"><div><PitchMap balls={Z.map((z) => z.d)} title={m.pl[b.p].n} /><p className="hint" style={{ textAlign: "center" }}><span className="badge badge-modeled">Modelled positions, real outcomes</span></p></div><div><h4 className="mini">Over by over</h4><div className="ovs2">{byOver(Z.map((z) => z.d)).map((o) => <button key={o.over} className={o.wickets ? "k" : ""} onClick={() => openDrawer({ title: `${m.pl[b.p].n}, over ${o.over + 1}`, balls: o.balls })} aria-label={`Over ${o.over + 1}: ${o.runs} runs, ${o.wickets} wickets`}><b>{o.runs}</b><small>{o.over + 1}</small></button>)}</div></div><div><h4 className="mini">Against each batter</h4><Split head="Batter" rows={group(Z, "bat")} /></div></div></td></tr>}</tbody>; })}
        </table></div>
      <p className="hint" style={{ marginTop: 14 }}>{fow.map((f) => <button key={f.w} className="fw" onClick={() => r.seek(f.i + 1)}>{f.w}-{f.r} ({f.name}, {f.ov})</button>)}{fow.length > 0 && "Pick a wicket to rewind the card to it."}</p>
    </>}
  </section>;
}

function Mix({ L }: { L: Seen[] }) {
  const f = L.filter((z) => z.d.ek !== "wides"), N = f.length || 1, R: [string, number, string][] = [["Dots", f.filter((z) => !z.d.rb).length, "#46544c"], ["Ones", f.filter((z) => z.d.rb === 1).length, C.run], ["Twos and threes", f.filter((z) => (z.d.rb > 1 && !z.d.bd)).length, C.run], ["Fours", f.filter((z) => z.d.bd === 4).length, C.four], ["Sixes", f.filter((z) => z.d.bd === 6).length, C.six]];
  return <div className="stack" style={{ gap: 7 }}>{R.map(([l, v, c]) => <div key={l} className="pbar"><span>{l}</span><div><i style={{ width: `${(100 * v) / N}%`, background: c }} /></div><b>{v}</b></div>)}</div>;
}
