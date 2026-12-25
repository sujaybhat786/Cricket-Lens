import { useMemo, useState, type ReactNode } from "react";
import { overs, score, type Fixture } from "../data";
import { stuck, useMatch, useReading, type LiveDetail, type LiveEvent, type LiveInnings, type LiveMatch } from "../live";
import { C, TEAM, useWidth } from "../../viz/common";
import { useNow } from "../pages/parts";
import { LiveBoard } from "./Boards";
import "../live.css";

const Fig = ({ l, v, s, hot }: { l: string; v: ReactNode; s?: ReactNode; hot?: boolean }) => <div className={hot ? "hot" : ""}><span>{l}</span><b className="d">{v}</b>{s && <small>{s}</small>}</div>;
/** Half the width of the projected total. Tried on 145 past first innings at three points each, the final total fell inside 61% of the time. */
const miss = (type: string, done: number) => Math.round(type === "ODI" ? 65 * (1 - done) + 3 : 30 * (1 - done) + 4);

const played = (m: LiveMatch) => m.sc.reduce((a, x) => a + x.n + x.r, 0);
/** A match being played, in full: the big board and everything we know under it. Both read the same score, whichever source is further on. */
export function LiveFull({ m: given, f, at, bad, children }: { m: LiveMatch; f?: Fixture; at?: string; bad?: boolean; children?: ReactNode }) {
  const { d, bad: dBad } = useMatch(given.id), fresh = !!d && (d.m.ended || (!given.ended && played(d.m) >= played(given))), m = fresh ? d.m : given;
  return <><LiveBoard m={m} f={f} /><div className="wrap"><LiveWindow m={m} d={d} at={(fresh && d.at) || at} bad={dBad || bad} />{children}</div></>;
}
/** A finished match we hold a score for but not every ball. */
export function PostMatch({ m: given, at }: { m: LiveMatch; at?: string }) { const { d, bad } = useMatch(given.id), m = d?.m.ended ? d.m : given; return <LiveWindow m={m} d={d} at={d?.at ?? at} bad={bad} />; }
export function LiveWindow({ m, d, at, bad }: { m: LiveMatch; d?: LiveDetail | null; at?: string; bad?: boolean }) {
  const R = useReading(m)!, { cur } = R, still = stuck(m, useNow(30000));
  const log = d?.log ?? [], inn = m.sc.length - 1, L = log.filter((x) => x[0] === inn);
  const then = cur && L.filter((x) => cur.n - x[3] >= 18 && cur.n - x[3] <= 48).sort((a, b) => Math.abs(cur.n - 30 - a[3]) - Math.abs(cur.n - 30 - b[3]))[0], same = R.chase && cur && log.filter((x) => x[0] === 0 && Math.abs(x[3] - cur.n) <= 6).sort((a, b) => Math.abs(a[3] - cur.n) - Math.abs(b[3] - cur.n))[0];
  const e = R.proj && cur ? miss(m.type, cur.n / R.max) : 0, opp = m.teams[R.first?.t ?? 0].n;
  if (d === undefined && !bad) return <div className="lw wait" />; // room for what is about to arrive, so nothing jumps
  return <div className="lw">
    {still && <p className="note">This score hasn't changed for {still}. Play may have stopped, or our source has stopped updating. It moves again as soon as they do.</p>}
    {cur && <div className="figs">
      {R.need > 0 && R.left > 0 && !m.ended && <Fig hot l="To win" v={R.need} s={`from ${R.left} balls`} />}
      {R.ask && !m.ended && <Fig l="Needed an over" v={R.ask.toFixed(2)} />}
      {m.ended ? m.sc.map((x, i) => <Fig key={i} l={`${m.teams[x.t].n}${m.sc.slice(0, i).some((y) => y.t === x.t) ? ", 2nd innings" : ""}`} v={x.n ? ((x.r / x.n) * 6).toFixed(2) : "–"} s="runs an over" />) : <Fig l="Run rate" v={R.rate?.toFixed(2) ?? "–"} />}
      {R.proj != null && cur.n / R.max < .95 && <Fig hot l="Heading for" v={`${R.proj - e}–${R.proj + e}`} s="our estimate" />}
      {then && !m.ended && <Fig l={`Last ${overs(cur.n - then[3])} overs`} v={`${cur.r - then[1]}/${cur.w - then[2]}`} />}
      {same && !m.ended && <Fig l={`${opp} at this point`} v={score(same[1], same[2])} s={`${overs(same[3])} overs`} />}
      {m.type === "Test" && !m.ended && R.lead !== 0 && <Fig l={R.lead > 0 ? "Lead" : "Trail by"} v={Math.abs(R.lead)} s={m.teams[cur.t].n} />}
      {m.toss && <Fig l="Toss" v={m.teams[m.toss[0]].c} s={`chose to ${m.toss[1]}`} />}
    </div>}
    {!cur && <p className="note">{m.toss ? `${m.teams[m.toss[0]].n} won the toss and chose to ${m.toss[1]}. ` : ""}The score appears here once the first ball is bowled.</p>}
    <div className="lw-two">
      {d?.card && !m.ended && <Crease c={d.card} m={m} />}
      {d?.card && m.ended && <Best c={d.card} m={m} />}
      {log.some((x, i) => log.some((y, j) => j < i && y[0] === x[0] && x[3] - y[3] <= 24)) && <section className="lw-box"><h2>{m.ended ? "Run by run" : "Runs so far"}</h2><Climb log={log} m={m} max={R.max} /></section>}
      {d && d.ev.length > 0 && <section className="lw-box"><h2>As it happened</h2><Feed ev={d.ev} m={m} /></section>}
    </div>
    {d?.card && <Card c={d.card} m={m} />}
    {d !== undefined && !d?.card && m.sc.length > 0 && <p className="note">{m.ended ? "The scorecard isn't here yet. It appears as soon as our source has it." : "Batting and bowling figures aren't available for this match yet. The score, run rate and chart keep updating."}</p>}
    <Stamp at={at} bad={bad} live={!m.ended} />
  </div>;
}

function Stamp({ at, bad, live }: { at?: string | null; bad?: boolean; live: boolean }) {
  const now = useNow(5000), s = at ? Math.max(0, Math.round((now - Date.parse(at)) / 1000)) : 0;
  if (!live && !bad) return <p className="stamp">Scores come from CricketData.org.</p>;
  return <p className="stamp">{bad ? "The last update failed, so this may be behind. We'll keep trying. " : at ? `Checked ${s < 90 ? `${Math.round(s / 5) * 5} seconds` : `${Math.round(s / 60)} minutes`} ago. ` : ""}{live && "This page updates by itself. Scores come from CricketData.org and run a few minutes behind play."}</p>;
}

function Crease({ c, m }: { c: LiveInnings[]; m: LiveMatch }) {
  const q = c.at(-1)!, bat = q.bat.filter((b) => !b[5]).sort((a, b) => Number(b[2] > 0) - Number(a[2] > 0)).slice(0, 2), bowl = [...q.bowl].sort((a, b) => b[4] - a[4] || a[3] / Math.max(1, a[1]) - b[3] / Math.max(1, b[1])).slice(0, 3);
  return <section className="lw-box"><h2>At the crease</h2><div className="crease">{bat.map((b) => <div key={b[0]}><span>{b[0]}</span><b className="d">{b[1]}</b><small>{b[2]} balls, {b[3]} {b[3] === 1 ? "four" : "fours"}, {b[4]} {b[4] === 1 ? "six" : "sixes"}</small></div>)}</div>
    {bowl.length > 0 && <><h3>{m.teams[1 - q.t].n}'s best with the ball</h3>{bowl.map((b) => <p key={b[0]} className="lw-row"><span>{b[0]}</span><b>{b[4]}/{b[3]}</b><small>{overs(b[1])} {b[1] === 6 ? "over" : "overs"}</small></p>)}</>}</section>;
}

/** Who won it, from the finished card. */
function Best({ c, m }: { c: LiveInnings[]; m: LiveMatch }) {
  const bat = c.flatMap((q) => q.bat.map((b) => ({ b, t: q.t }))).sort((x, y) => y.b[1] - x.b[1]).slice(0, 5), bowl = c.flatMap((q) => q.bowl.map((b) => ({ b, t: (1 - q.t) as 0 | 1 }))).filter((x) => x.b[4]).sort((x, y) => y.b[4] - x.b[4] || x.b[3] - y.b[3]).slice(0, 5);
  const sum = (k: 3 | 4) => ([0, 1] as const).map((t) => c.filter((q) => q.t === t).reduce((a, q) => a + q.bat.reduce((s, b) => s + b[k], 0), 0)), ex = ([0, 1] as const).map((t) => c.filter((q) => q.t === t).reduce((a, q) => a + q.ex, 0)), tag = (t: 0 | 1) => <i className="tm" style={{ background: TEAM[t] }} aria-label={m.teams[t].n} />;
  return <><section className="lw-box"><h2>Best with the bat</h2>{bat.map(({ b, t }, i) => <p key={i} className="lw-row"><span>{tag(t)}{b[0]}</span><b>{b[1]}{b[5] ? "" : "*"}</b><small>{b[2]} balls</small></p>)}</section>
    <section className="lw-box"><h2>Best with the ball</h2>{bowl.map(({ b, t }, i) => <p key={i} className="lw-row"><span>{tag(t)}{b[0]}</span><b>{b[4]}/{b[3]}</b><small>{overs(b[1])} overs</small></p>)}</section>
    <section className="lw-box"><h2>Side by side</h2><table className="sbs"><thead><tr><th /><th>{tag(0)}{m.teams[0].c}</th><th>{tag(1)}{m.teams[1].c}</th></tr></thead><tbody>{([["Fours", sum(3)], ["Sixes", sum(4)], ["Extras gained", ex]] as const).map(([l, v]) => <tr key={l}><td>{l}</td><td><b className="d">{v[0]}</b></td><td><b className="d">{v[1]}</b></td></tr>)}</tbody></table></section></>;
}

const SAY: Record<string, string> = { "50": "Fifty", "100": "Hundred", "150": "150 up", "200": "Double hundred", "5w": "Five wickets", W: "Out", new: "New innings" };
function Feed({ ev, m }: { ev: LiveEvent[]; m: LiveMatch }) {
  const [all, set] = useState(false), L = [...ev].reverse();
  return <><ol className="feed">{L.slice(0, all ? 80 : 6).map((e, i) => <li key={`${ev.length - i}`} className={e.k === "W" ? "w" : ""}><b>{SAY[e.k] ?? e.k}</b><span>{e.k === "new" ? `${e.n} start batting` : `${e.n}, ${e.x}`}</span>{e.at && <small>{m.teams[m.sc[e.i]?.t ?? 0].c} {score(e.at[0], e.at[1])}, {overs(e.at[2])} overs</small>}</li>)}</ol>{L.length > 6 && <button className="more" onClick={() => set(!all)}>{all ? "Show fewer" : `Show all ${L.length}`}</button>}</>;
}

/** Runs by over, from every score we have seen. Solid where we were following, dashed across gaps. */
function Climb({ log, m, max }: { log: LiveDetail["log"]; m: LiveMatch; max: number }) {
  const [ref, W] = useWidth(), H = W < 500 ? 220 : 270, [at, set] = useState<number | null>(null), S = useMemo(() => m.sc.map((x, i) => ({ t: x.t, L: [[i, 0, 0, 0] as [number, number, number, number], ...log.filter((l) => l[0] === i)] })).filter((s) => s.L.length > 1), [log, m.sc]);
  const X = Math.max(max, ...S.map((s) => s.L.at(-1)![3])), Y = Math.max(20, ...S.map((s) => s.L.at(-1)![1])) * 1.1, x = (n: number) => 34 + (n / X) * (W - 34 - 68), y = (r: number) => H - 24 - (r / Y) * (H - 40), step = [6, 12, 30, 60, 120, 180, 240].find((s) => X / s <= 7) ?? 300, ry = [25, 50, 100, 200].find((s) => Y / s <= 5) ?? 300;
  const tone = (s: (typeof S)[0]) => TEAM[s.t], ends = S.map((s) => ({ s, z: s.L.at(-1)! })).sort((a, b) => b.z[1] - a.z[1]); let ly = -99;
  const near = (s: (typeof S)[0]) => s.L.reduce((a, b) => (Math.abs(b[3] - at!) < Math.abs(a[3] - at!) ? b : a));
  return <div ref={ref} className="lw-climb"><svg width={W} height={H} role="img" aria-label={`Runs by over. ${S.map((s) => `${m.teams[s.t].n} ${s.L.at(-1)![1]} for ${s.L.at(-1)![2]} after ${overs(s.L.at(-1)![3])} overs`).join(". ")}`} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); set(Math.max(0, Math.min(X, ((e.clientX - r.left - 34) / (W - 102)) * X))); }} onPointerLeave={() => set(null)}>
    {Array.from({ length: Math.floor(Y / ry) + 1 }, (_, i) => i * ry).map((r) => <g key={r}><line x1="34" x2={W - 68} y1={y(r)} y2={y(r)} stroke="var(--line)" /><text x="28" y={y(r) + 4} textAnchor="end">{r}</text></g>)}
    {Array.from({ length: Math.floor(X / step) + 1 }, (_, i) => i * step).map((n) => <text key={n} x={x(n)} y={H - 6} textAnchor="middle">{n / 6}</text>)}
    {S.map((s, k) => <g key={k} stroke={tone(s)} strokeWidth="2.5" strokeLinecap="round" opacity={S.length > 2 && k < S.length - 2 ? .5 : 1}>{s.L.slice(1).map((b, i) => { const a = s.L[i]; return <line key={i} x1={x(a[3])} y1={y(a[1])} x2={x(b[3])} y2={y(b[1])} strokeDasharray={b[3] - a[3] > 24 ? "2 7" : undefined} />; })}</g>)}
    {S.map((s) => s.L.slice(1).map((b, i) => b[2] > s.L[i][2] && b[3] - s.L[i][3] <= 24 && <circle key={`${s.t}${i}`} cx={x(b[3])} cy={y(b[1])} r="4.5" fill={C.wkt} stroke={C.bg} strokeWidth="2" />))}
    {ends.map(({ s, z }) => { const Y0 = Math.max(ly + 15, y(z[1]) + 4); ly = Y0; return <text key={z[0]} className="end" x={x(z[3]) + 9} y={Y0}>{m.teams[s.t].c} {z[1]}</text>; })}
    {at != null && <line x1={x(at)} x2={x(at)} y1="8" y2={H - 24} stroke="var(--line2)" />}
  </svg><p>{at != null ? S.map((s) => { const p = near(s); return `${m.teams[s.t].c} ${score(p[1], p[2])} after ${overs(p[3])}`; }).join(", ") : S.some((s) => s.L.slice(1).some((b, i) => b[3] - s.L[i][3] > 24)) ? "Red dots are wickets. Dashed where we weren't following." : "Red dots are wickets."}</p></div>;
}

function Card({ c, m }: { c: LiveInnings[]; m: LiveMatch }) {
  const [pick, set] = useState<number | null>(null), i = Math.min(pick ?? c.length - 1, c.length - 1), q = c[i], z = m.sc[i], nth = (k: number) => (c.slice(0, k + 1).filter((x) => x.t === c[k].t).length > 1 ? ", 2nd innings" : "");
  const came = q.bat.filter((b) => b[2] > 0 || b[5]), wait = q.bat.filter((b) => !b[2] && !b[5]), atC = wait.splice(0, Math.max(0, 2 - came.filter((b) => !b[5]).length)), bat = m.ended ? came : [...came, ...atC];
  return <section className="lw-card" aria-label="Scorecard"><h2 className="d h2">Scorecard</h2><div className="seg" role="group" aria-label="Innings">{c.map((x, k) => <button key={k} aria-pressed={k === i} onClick={() => set(k)}>{m.teams[x.t].n}{nth(k)}</button>)}</div>
    <div className="lw-two"><div><table><thead><tr><th>Batting</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead><tbody>{bat.map((b) => <tr key={b[0]} className={b[5] ? "" : "in"}><td><b>{b[0]}</b><small>{b[5] || "not out"}</small></td><td><b>{b[1]}</b></td><td>{b[2]}</td><td>{b[3]}</td><td>{b[4]}</td><td>{b[2] ? Math.round((100 * b[1]) / b[2]) : "–"}</td></tr>)}</tbody>{z && <tfoot><tr><td>Extras {q.ex}</td><td colSpan={5}><b className="d">{score(z.r, z.w)}</b> ({overs(z.n)} overs)</td></tr></tfoot>}</table>{wait.length > 0 && <p className="stamp">{m.ended ? "Did not bat" : "Still to come"}: {wait.map((b) => b[0]).join(", ")}</p>}</div>
      <table><thead><tr><th>Bowling</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead><tbody>{q.bowl.map((b) => <tr key={b[0]}><td><b>{b[0]}</b></td><td>{overs(b[1])}</td><td>{b[2]}</td><td>{b[3]}</td><td><b>{b[4]}</b></td><td>{b[1] ? ((b[3] / b[1]) * 6).toFixed(1) : "–"}</td></tr>)}</tbody></table></div>
  </section>;
}
