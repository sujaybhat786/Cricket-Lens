import { useMemo, useState } from "react";
import type { SquadRow, TeamBook, TeamRow, VenueRow } from "../data/types";
import { PACE_TYPES, SPIN_TYPES } from "../data/types";
import { useFmt, type Fmt } from "../data/format";
import { dayYear, useData, type Index } from "../site/data";
import { A } from "../site/router";
import { useStore } from "../state/store";
import { Panel } from "../components/Panel";
import { StatTile } from "../components/Shell";
import { Mini } from "../site/match/Flag";
import { Radar } from "../viz/SmallCharts";
import { rate, teamRadar } from "./skills";

/** Runs scored and conceded an over in each phase, with the competition average marked. */
export function PhaseBars({ t, b, f }: { t: TeamRow; b: TeamBook; f: Fmt }) {
  const top = Math.max(...[...t.bat, ...t.bowl, ...b.comp].map((x) => rate(x) ?? 0)) * 1.12;
  return <div className="stack">{f.names.map((n, i) => { const c = rate(b.comp[i]) ?? 0; return <div key={n}><p className="mono hint">{n}, average {c}</p>{([["Scores", rate(t.bat[i]), "var(--accent)"], ["Concedes", rate(t.bowl[i]), "var(--blue)"]] as const).map(([l, v, k]) => <div key={l} className="pbar"><span>{l}</span><div><i style={{ width: `${((v ?? 0) / top) * 100}%`, background: k }} /><u style={{ left: `${(c / top) * 100}%` }} /></div><b>{v ?? "–"}</b></div>)}</div>; })}<p className="mono hint">The white mark is the average. Scoring above it is good, conceding below it is good.</p></div>;
}

function XIBuilder({ t, f }: { t: TeamRow; f: Fmt }) {
  const [xi, set] = useState<string[]>([]), P = t.sq.filter((c) => xi.includes(c.i)), min = f.key === "Test" ? 120 : 24, has = (K: string[]) => P.filter((c) => c.b && K.includes(c.b) && c.bowl[1] >= min), spin = has(SPIN_TYPES), pace = has(PACE_TYPES), left = P.filter((c) => c.h === "L").length, N = (L: SquadRow[]) => L.map((x) => x.n.split(" ").pop()).join(", ");
  const late = P.filter((c) => c.p[2][1] >= 18 && (c.p[2][0] / c.p[2][1]) * 6 <= f.team.death[1] * .82), early = P.filter((c) => c.p[0][1] >= 18), keep = P.filter((c) => c.w), arm = P.filter((c) => c.b && ["LF", "LM", "SLA", "LWS"].includes(c.b)), need = f.key === "Test" ? 4 : 5;
  const checks: [boolean, string][] = [[keep.length > 0, keep.length ? `Keeper: ${N(keep)}` : "No wicketkeeper picked"], [spin.length + pace.length >= need, `${spin.length + pace.length} regular bowlers, ${need} needed`], [late.length >= 2, late.length ? `${f.names[2]}: ${N(late)}` : `Nobody proven in the ${f.names[2].toLowerCase()} overs`], [early.length >= 2, `${early.length} with ${f.names[0].toLowerCase()} experience`], [left >= 2 && left <= 6, `${left} left-handed batter${left === 1 ? "" : "s"}${left < 2 ? ", so one type of spin can settle in" : ""}`], [arm.length > 0, arm.length ? `Left-arm option: ${N(arm)}` : "No left-arm bowler"], [spin.length >= (f.key === "Test" ? 1 : 2), `${spin.length} regular spinner${spin.length === 1 ? "" : "s"}`]];
  return <><p className="mono hint" style={{ marginBottom: 10 }}>{xi.length} of 11 picked.{xi.length > 0 && <> <button className="chip" onClick={() => set([])}>Clear</button></>}</p><div className="chip-row">{t.sq.map((c) => { const on = xi.includes(c.i); return <button key={c.i} className={`chip ${on ? "active" : ""}`} aria-pressed={on} disabled={!on && xi.length === 11} onClick={() => set(on ? xi.filter((x) => x !== c.i) : [...xi, c.i])}>{c.n}<small> {[c.h === "L" && "left", c.w && "keeper", c.b && c.bowl[1] >= min && (SPIN_TYPES.includes(c.b) ? "spin" : "pace")].filter(Boolean).join(", ")}</small></button>; })}</div>
    {P.length > 0 && <ul className="checks">{checks.map(([ok, x]) => <li key={x} className={ok ? "ok" : ""}><b aria-hidden="true">{ok ? "✓" : "✕"}</b><span className="sr">{ok ? "Covered: " : "Gap: "}</span>{x}</li>)}</ul>}</>;
}

function fit(t: TeamRow, v: VenueRow, b: TeamBook, f: Fmt) {
  let s = 5; const why: string[] = [], sum = (x: number[][]) => rate([x.reduce((a, q) => a + q[0], 0), x.reduce((a, q) => a + q[1], 0)]) ?? 0, fs = b.venues.filter((x) => x.f), mean = fs.reduce((a, x) => a + x.f!, 0) / Math.max(1, fs.length), rr = sum(t.bat), cr = sum(b.comp), de = rate(t.bowl[2]) ?? 99, dc = rate(b.comp[2]) ?? 0, sp = rate(v.s), pa = rate(v.p);
  if (v.f && v.f > mean * 1.05) { if (rr > cr) { s += 1.5; why.push("a high-scoring ground suits how fast they bat"); } if (de < dc) { s += 1; why.push(`they stay tight in the ${f.names[2].toLowerCase()} overs`); } }
  if (v.f && v.f < mean * .95 && sum(t.bowl) < cr) { s += 1.5; why.push("a low-scoring ground suits their bowling"); }
  if (sp && pa) { const q = t.sq.filter((c) => c.b && SPIN_TYPES.includes(c.b)).reduce((a, c) => a + c.bowl[1], 0), z = t.sq.filter((c) => c.b && PACE_TYPES.includes(c.b)).reduce((a, c) => a + c.bowl[1], 0), share = q / (q + z || 1); if (sp < pa * .94 && share > .42) { s += 1.5; why.push("spin goes for less here and they bowl a lot of it"); } if (pa < sp * .94 && share < .38) { s += 1.5; why.push("pace goes for less here and their attack is built on it"); } }
  return { s: Math.min(10, s), why: why.length ? why.join("; ") : "nothing here clearly helps or hurts them" };
}

export function TeamLab({ codes, bucket }: { codes: [string, string]; bucket: string }) {
  const f = useFmt(), { data: b, error, retry } = useData<TeamBook>(`t/${bucket}.json`), ix = useData<Index>("index.json").data, { teamId, setTeam, compareTeamId, setCompareTeam } = useStore();
  const t = b?.teams.find((x) => x.c === (teamId ?? codes[0])) ?? b?.teams[0], rc = compareTeamId ?? (t?.c === codes[0] ? codes[1] : codes[0]), rival = b?.teams.find((x) => x.c === rc && x !== t) ?? null, open = useMemo(() => new Map(ix?.matches.map((m) => [m.id, m.res])), [ix]);
  if (error) return <p className="scout-note warn">{error === "404" ? "We hold no team records for this competition yet." : <>Team records didn't load. <button className="chip" onClick={retry}>Try again</button></>}</p>;
  if (!b || !t) return <div className="panel" style={{ minHeight: 420 }}>Loading the teams</div>;
  const H = rival ? t.m.filter((x) => x[2] === rival.c).reverse() : [], order = [...b.teams].sort((x, y) => +codes.includes(y.c) - +codes.includes(x.c));
  return <section aria-label="Team Lab">
    <div className="reel">{order.map((x) => <button key={x.c} className={`picker-card team ${x === t ? "selected" : ""}`} aria-pressed={x === t} onClick={() => { setTeam(x.c); if (rc === x.c) setCompareTeam(null); }}><Mini c={x.c} /><b>{x.c}</b><small>{x.n}</small></button>)}</div>
    <div className="panel ident"><div><h2>{t.n}</h2><p className="mono hint">{b.n} matches in this competition since {dayYear(b.since)}</p></div><div className="tiles"><StatTile label="Played" value={t.m.length} /><StatTile label="Won" value={t.won} accent /><StatTile label="Won, %" value={Math.round((100 * t.won) / Math.max(1, t.m.length))} /><StatTile label="Players used" value={t.sq.length} /></div></div>
    <div className="grid grid-2">
      <Panel title="Team shape" tier="DERIVED" n={t.m.length} nUnit="matches" sub="Six strengths against the rest of the competition. Fielding counts catches and run-outs only, because drops aren't recorded."><Radar axes={teamRadar(t, b, f)} ghost={rival ? teamRadar(rival, b, f) : null} name={t.n} ghostName={rival?.n} /></Panel>
      <Panel title="Phase by phase" tier="DERIVED" sub="Runs an over with the bat, and conceded with the ball."><PhaseBars t={t} b={b} f={f} /></Panel>
      <Panel title="Pick an XI" tier="DERIVED" wide sub="Choose eleven and see what the side covers and what it lacks. These are simple rules on past records, not a prediction."><XIBuilder key={t.c} t={t} f={f} /></Panel>
      <Panel title="Grounds that suit them" tier="DERIVED" sub="A rough score out of 10 from each ground's record. Five is neutral."><div className="stack">{b.venues.slice(0, 6).map((v) => { const x = fit(t, v, b, f); return <div key={v.n} className="ven"><div><b>{v.n}</b><p className="mono hint">{v.m} match{v.m > 1 ? "es" : ""}{v.m < 4 && ", a small sample"}. First innings {v.f ?? "–"}{v.ch[1] > 0 && `, chasers won ${v.ch[0]} of ${v.ch[1]}`}. Spin {rate(v.s) ?? "–"}, pace {rate(v.p) ?? "–"} an over.</p><p>{x.why}</p></div><b className="stat-big" style={{ color: x.s >= 7 ? "var(--accent)" : undefined }}>{x.s}</b></div>; })}</div></Panel>
      <Panel title="Head to head" tier="RECORDED" sub="Also the purple shape on the radar."><select className="select" aria-label="Opponent" value={rival?.c ?? ""} onChange={(e) => setCompareTeam(e.target.value || null)} style={{ marginBottom: 14 }}>{b.teams.filter((x) => x !== t).map((x) => <option key={x.c} value={x.c}>{x.n}</option>)}</select>
        {rival && <><div className="tiles" style={{ marginBottom: 12 }}><StatTile label={t.c} value={H.filter((x) => x[3] === 1).length} accent /><StatTile label={rival.c} value={H.filter((x) => x[3] === 0).length} /><StatTile label="No winner" value={H.filter((x) => x[3] === -1).length} /></div>{H.slice(0, 10).map(([id, d, , r]) => { const w = open.get(id) ?? (r === 1 ? `${t.n} won` : r === 0 ? `${rival.n} won` : "No winner"); return <p key={id} className="ln">{open.has(id) ? <A to={`/match/${id}`} style={{ textDecoration: "underline" }}>{w}</A> : w}<span>{dayYear(d)}</span></p>; })}{!H.length && <p className="hint">They haven't met in this competition since {dayYear(b.since)}.</p>}</>}</Panel>
    </div>
  </section>;
}
