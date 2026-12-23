import { useMemo } from "react";
import type { LabMatch } from "../data/types";
import { BOWL_TYPE_LABELS } from "../data/types";
import { aggBatting, aggBowling, oversStr, partnerships } from "../data/analytics";
import { dayYear, overs, scorecard, score, type Battle, type Ground, type Match, type Pre } from "../site/data";
import type { LiveMatch } from "../site/live";
import { StatTile } from "../components/Shell";
import { SampleBadge } from "../components/Badge";
import { A } from "../site/router";
import { Tug } from "../site/match/Hero";
import { Skyline } from "../site/match/Skyline";
import { TEAM } from "../viz/common";

export const hand = (h?: string) => (h === "L" ? "Left-hander" : h === "R" ? "Right-hander" : "Hand not known");
/** Every ball between two players, oldest first. */
export const Beads = ({ s }: { s: string }) => <span className="beads" aria-hidden="true">{[...s].map((c, i) => <i key={i} className={c === "W" ? "k" : c === "6" ? "x" : c === "4" ? "f" : c === "0" ? "o" : ""}>{c === "0" ? "" : c}</i>)}</span>;

export function BattleCard({ b, par, seq }: { b: Battle; par: number; seq?: boolean }) {
  const sr = b.b ? (b.r / b.b) * 100 : 0, edge = b.o >= 2 && b.b / b.o < 40 ? "bowler" : sr >= par * 1.12 && !b.o ? "batter" : b.o ? "bowler" : sr >= par ? "batter" : "even";
  return <div className={`battle ${edge}`}><div className="bh"><b><A to={`/player/${b.x.i}`}>{b.x.n}</A></b> <span>v</span> <b><A to={`/player/${b.y.i}`}>{b.y.n}</A></b></div>
    <p className="mono">{hand(b.x.h)} v {b.y.b ? BOWL_TYPE_LABELS[b.y.b].toLowerCase() : "bowling type not known"}</p>
    <p className="bn"><b className="stat-big">{b.r}</b> off {b.b}<b className={`stat-big ${b.o ? "w" : ""}`}>{b.o}</b> out<b className="stat-big">{sr.toFixed(0)}</b> SR</p>
    {seq && b.s && <Beads s={b.s.slice(-60)} />}{b.b < 30 && <SampleBadge n={b.b} />}</div>;
}

export function PreReport({ m, pre, par }: { m: Match; pre: Pre; par: number }) {
  const [a, b] = m.teams, { h, v } = pre;
  return <><p className="panel-sub">How it looked that morning. Nothing from this match is counted here.</p><div className="grid grid-3">
    <div><h3 className="mini">Head to head</h3>{h.n ? <><div className="tiles"><StatTile label={a.c} value={h.w[a.c] ?? 0} accent={(h.w[a.c] ?? 0) > (h.w[b.c] ?? 0)} /><StatTile label={b.c} value={h.w[b.c] ?? 0} accent={(h.w[b.c] ?? 0) > (h.w[a.c] ?? 0)} /><StatTile label="Played" value={h.n} sub={`since ${h.since}`} /></div>{h.last.map(([id, d, r]) => <p key={id} className="ln">{r}<span>{dayYear(d)}</span></p>)}</> : <p className="scout-note warn">These two had not met before in our {m.type} records.</p>}</div>
    <div><h3 className="mini">This ground before the match</h3><GroundTiles v={v} type={m.type} /></div>
    <div><h3 className="mini">Battles to watch</h3>{pre.b.length ? <div className="stack">{pre.b.slice(0, 3).map((x) => <BattleCard key={x.x.i + x.y.i} b={x} par={par} />)}</div> : <p className="scout-note warn">No batter and bowler here had faced each other often enough to compare.</p>}</div>
  </div></>;
}
export function GroundTiles({ v, type }: { v: Ground | null; type: string }) {
  if (!v) return <p className="scout-note warn">We have no earlier {type}s at this ground.</p>;
  return <><div className="tiles"><StatTile label="Average first innings" value={v.avg} accent />{v.ch != null && <StatTile label="Won by the chasing side" value={`${v.ch}%`} />}<StatTile label="Spin, runs an over" value={v.spin[0]} decimals={2} /><StatTile label="Pace, runs an over" value={v.pace[0]} decimals={2} /></div><p className={`scout-note ${v.m < 5 ? "warn" : ""}`} style={{ marginTop: 14 }}>{v.m < 5 ? `Only ${v.m} ${type}${v.m === 1 ? "" : "s"} here since ${v.since}, so treat these as hints.` : `From ${v.m} ${type}s here since ${v.since}.`} This is past scoring, not a pitch report.</p></>;
}

export function PostReport({ m, lab, full, seek, pos }: { m: Match; lab: LabMatch; full: boolean; seek: (p: number) => void; pos: number }) {
  const R = useMemo(() => {
    const bat: { n: string; id: string; t: 0 | 1; r: number; b: number; no: boolean }[] = [], bowl: { n: string; id: string; t: 0 | 1; w: number; r: number; o: number }[] = [];
    m.I.forEach((q) => { if (q.so) return; const c = scorecard(q); c.bat.forEach((x) => bat.push({ n: m.pl[x.p].n, id: m.pl[x.p].i, t: q.t, r: x.r, b: x.b, no: !x.out })); c.bowl.forEach((x) => bowl.push({ n: m.pl[x.p].n, id: m.pl[x.p].i, t: (1 - q.t) as 0 | 1, w: x.w, r: x.r, o: x.n })); });
    const real = lab.innings.filter((q) => !q.so), side = (t: number) => real.filter((q) => q.t === t).flatMap((q) => q.deliveries), P = [1, 2, 3].map((p) => [0, 1].map((t) => { const b = side(t).filter((d) => d.ph === p), a = aggBowling(b); return { r: b.reduce((s, d) => s + d.rt, 0), n: a.balls, w: b.filter((d) => d.wk).length }; }));
    const tot = [0, 1].map((t) => { const b = side(t), a = aggBatting(b); return { ...a, ex: b.reduce((s, d) => s + d.re, 0) }; }), stands = real.flatMap((q) => partnerships(q.deliveries).map((s) => ({ ...s, t: q.t }))).sort((a, b) => b.runs - a.runs).slice(0, 5);
    return { bat: bat.sort((a, b) => b.r - a.r).slice(0, 5), bowl: bowl.sort((a, b) => b.w - a.w || a.r - b.r).slice(0, 5), P, tot, stands };
  }, [m, lab]);
  const turn = lab.keyMoments[0], c = lab.short, Row = ({ l, a, b, hi = true }: { l: string; a: number | null; b: number | null; hi?: boolean }) => { const s = (a ?? 0) + (b ?? 0) || 1, w = hi ? (a ?? 0) > (b ?? 0) : (a ?? 0) < (b ?? 0); return <div className="cmp"><b style={{ color: w ? TEAM[0] : undefined }}>{a ?? "–"}</b><span>{l}<i><u style={{ width: `${((a ?? 0) / s) * 100}%` }} /></i></span><b style={{ color: !w && a !== b ? TEAM[1] : undefined }}>{b ?? "–"}</b></div>; };
  return <><div className="grid grid-3">
    <div><h3 className="mini">How it was won</h3><p className="verdict">{m.res}</p>{m.story.map((x) => <p key={x} className="ln">{x}</p>)}{turn && <button className="scout-note link" onClick={() => seek(turn.i + 1)}><b>The turning point.</b> {turn.desc}{turn.wpFrom != null && `, a ${(turn.swing * 100).toFixed(0)} point swing`}. Over {turn.ov}.{turn.b}, {turn.team} batting.</button>}{m.toss && <p className="ln">{m.teams[m.toss[0]].n} won the toss and chose to {m.toss[1]}.</p>}</div>
    <div><h3 className="mini">Best with the bat</h3>{R.bat.map((x, i) => <A key={x.id + i} to={`/player/${x.id}`} className="perf"><i style={{ width: `${(x.r / Math.max(1, R.bat[0].r)) * 100}%`, background: TEAM[x.t] }} /><span>{x.n}</span><b>{x.r}{x.no ? "*" : ""}</b><small>({x.b})</small></A>)}
      <h3 className="mini" style={{ marginTop: 18 }}>Best with the ball</h3>{R.bowl.filter((x) => x.w).map((x, i) => <A key={x.id + i} to={`/player/${x.id}`} className="perf"><i style={{ width: `${(x.w / Math.max(1, R.bowl[0].w)) * 100}%`, background: TEAM[x.t] }} /><span>{x.n}</span><b>{x.w}/{x.r}</b><small>({oversStr(x.o)})</small></A>)}</div>
    <div><h3 className="mini">Side by side</h3><div className="cmp hd"><b style={{ color: TEAM[0] }}>{c[0]}</b><span /><b style={{ color: TEAM[1] }}>{c[1]}</b></div><Row l="Fours" a={R.tot[0].fours} b={R.tot[1].fours} /><Row l="Sixes" a={R.tot[0].sixes} b={R.tot[1].sixes} /><Row l="Dot balls, %" a={R.tot[0].dotPct} b={R.tot[1].dotPct} hi={false} />{R.P.map((p, i) => (p[0].n + p[1].n > 0) && <Row key={i} l={`${lab.fmt.names[i]}, runs an over`} a={p[0].n ? +((p[0].r / p[0].n) * 6).toFixed(2) : null} b={p[1].n ? +((p[1].r / p[1].n) * 6).toFixed(2) : null} />)}<Row l="Extras gained" a={R.tot[0].ex} b={R.tot[1].ex} /></div>
  </div>
  {full && <div className="grid grid-2" style={{ marginTop: 26, gridTemplateColumns: undefined }}><div><h3 className="mini">Round the ground</h3><Skyline m={m} pos={pos} seek={seek} /></div><div><h3 className="mini">Biggest stands</h3>{R.stands.map((s, i) => <p key={i} className="perf"><i style={{ width: `${(s.runs / R.stands[0].runs) * 100}%`, background: TEAM[s.t] }} /><span>{s.pair.join(" and ")}</span><b>{s.runs}{s.unbroken ? "*" : ""}</b><small>({s.balls})</small></p>)}<h3 className="mini" style={{ marginTop: 24 }}>Turning points</h3>{lab.keyMoments.slice(0, 6).map((k) => <button key={k.i} className="ln link" onClick={() => seek(k.i + 1)}>{k.desc}<span>{k.team} {k.score}, {k.ov}.{k.b}</span></button>)}</div></div>}</>;
}

/** The live scorecard, in the slot the reports use before and after a match. */
export function LiveReport({ L, at, bad, win }: { L: LiveMatch; at?: string; bad?: boolean; win?: number | null }) {
  return <><div className="live-top">{L.sc.map((s, i) => <div key={i}><span className="stat-label">{L.teams[s.t].n}</span><b className="d">{score(s.r, s.w)}</b><span className="mono">{overs(s.n)} overs</span></div>)}</div><p className="verdict">{L.status}</p>{win != null && <Tug a={win} codes={[L.teams[0].c, L.teams[1].c]} label="Estimated win chance" />}
    {[...L.inn].reverse().map((q, i) => <div key={i} className="grid grid-2" style={{ marginTop: 20 }}><table className="data-table"><caption>{L.teams[q.t].n} batting</caption><thead><tr>{["Batter", "R", "B", "4s", "6s", "SR"].map((x) => <th key={x}>{x}</th>)}</tr></thead><tbody>{q.bat.map((b, j) => <tr key={j}><td><b>{b.n}</b><small>{b.out}</small></td><td><b>{b.r}</b></td><td>{b.b}</td><td>{b.f}</td><td>{b.s}</td><td>{b.b ? ((b.r / b.b) * 100).toFixed(0) : "–"}</td></tr>)}</tbody></table>
      <table className="data-table"><caption>{L.teams[1 - q.t].n} bowling</caption><thead><tr>{["Bowler", "O", "M", "R", "W", "Econ"].map((x) => <th key={x}>{x}</th>)}</tr></thead><tbody>{q.bowl.map((b, j) => <tr key={j}><td><b>{b.n}</b></td><td>{overs(b.n2)}</td><td>{b.m}</td><td>{b.r}</td><td><b>{b.w}</b></td><td>{b.n2 ? ((b.r / b.n2) * 6).toFixed(1) : "–"}</td></tr>)}</tbody></table></div>)}
    <p className="panel-sub" style={{ marginTop: 14 }}>Scores by CricketData.org, about a minute behind play.{at ? ` Updated ${new Date(at).toLocaleTimeString()}.` : ""}{bad ? " The last update failed, so this may be behind." : ""}</p></>;
}
