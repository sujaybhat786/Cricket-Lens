import { useMemo } from "react";
import type { Battle, Preview, Squaddie } from "../site/data";
import { useData } from "../site/data";
import { toPlayer, type Dossier } from "../data/adapt";
import type { Fmt } from "../data/format";
import type { Player } from "../data/types";
import { BOWL_TYPE_LABELS, PACE_TYPES, SPIN_TYPES } from "../data/types";
import { aggBatting, aggBowling } from "../data/analytics";
import { diverge } from "../viz/common";
import { WagonWheel } from "../viz/WagonWheel";
import { PitchMap } from "../viz/PitchMap";
import { Radar } from "../viz/SmallCharts";
import { Panel } from "../components/Panel";
import { StatTile } from "../components/Shell";
import { batterRadar, bowlerRadar } from "./skills";
import { Beads, hand } from "./Reports";

export type Pair = { x: string; y: string };
/** All-time meetings between one side's batters and the other's bowlers. */
export function Heat({ f, side, pair, pick, fmt }: { f: Preview; side: 0 | 1; pair: Pair; pick: (p: Pair) => void; fmt: Fmt }) {
  const M = f.mx[side], who = useMemo(() => new Map(Object.values(f.squad).flat().map((p) => [p.i, p])), [f]), last = (i: string) => who.get(i)?.n.split(" ").pop() ?? "", dup = (i: string) => [...who.values()].filter((p) => p.n.split(" ").pop() === last(i)).length > 1, S = (i: string) => (dup(i) ? `${who.get(i)!.n[0]} ${last(i)}` : last(i));
  if (!M?.x.length || !M.y.length) return <p className="scout-note warn">None of these players have met in our records.</p>;
  return <div style={{ overflowX: "auto" }}><table className="mx"><thead><tr><th />{M.y.map((y) => <th key={y} scope="col"><span>{S(y)}</span></th>)}</tr></thead><tbody>{M.x.map((x, i) => <tr key={x}><th scope="row">{S(x)}</th>{M.y.map((y, j) => { const c = M.c[i][j]; if (!c) return <td key={y}><button disabled aria-label={`${S(x)} and ${S(y)} have not met`} /></td>; const [r, b, o] = c, sr = (100 * r) / Math.max(1, b), t = Math.max(-1, Math.min(1, (sr - fmt.par) / (fmt.par * .6))) * Math.min(1, b / 24); return <td key={y}><button className={o ? "o" : ""} aria-pressed={pair.x === x && pair.y === y} aria-label={`${S(x)} against ${S(y)}: ${r} off ${b}, out ${o}`} style={{ background: diverge(t), color: "#f2fff8" }} onClick={() => pick({ x, y })}>{r}/{b}{o > 0 && <small style={{ display: "block", fontSize: 11.5 }}>out {o}</small>}</button></td>; })}</tr>)}</tbody></table></div>;
}

const kinds = (b?: string) => (!b ? [] : PACE_TYPES.includes(b) ? PACE_TYPES : SPIN_TYPES);
/** Pick any batter and any bowler from the other side; everything we know about the contest appears. */
export function Desk({ f, fmt, pair, pick }: { f: Preview; fmt: Fmt; pair: Pair; pick: (p: Pair) => void }) {
  const codes = f.teams.map((t) => t.c), sideOf = (i: string) => (f.squad[codes[0]].some((p) => p.i === i) ? 0 : 1), all = Object.values(f.squad).flat(), X = all.find((p) => p.i === pair.x), Y = all.find((p) => p.i === pair.y);
  const canBowl = (p: Squaddie) => p.s[4] >= 12, side = X ? sideOf(X.i) : 0, dx = useData<Dossier>(`l/${pair.x}.json`), dy = useData<Dossier>(`l/${pair.y}.json`);
  const px = useMemo(() => (dx.data?.f[fmt.key]?.bat ? toPlayer(dx.data, fmt) : null), [dx.data, fmt]), py = useMemo(() => (dy.data?.f[fmt.key]?.bowl ? toPlayer(dy.data, fmt) : null), [dy.data, fmt]);
  if (!X || !Y) return null;
  const M = f.mx[side], cell = M?.c[M.x.indexOf(X.i)]?.[M.y.indexOf(Y.i)] || null, seq = f.battles.find((b: Battle) => b.x.i === X.i && b.y.i === Y.i)?.s;
  return <Panel title="Scouting desk" tier="DERIVED" wide sub="Pick a batter and a bowler from opposite sides. The shapes, the wagon wheel and the pitch map all redraw for that contest.">
    <div className="desk"><label>Batter<select className="select" value={X.i} onChange={(e) => { const s = sideOf(e.target.value); pick({ x: e.target.value, y: s === side ? Y.i : f.squad[codes[1 - s]].filter(canBowl).sort((a, b) => b.s[2] - a.s[2])[0]?.i ?? Y.i }); }}>{f.teams.map((t) => <optgroup key={t.c} label={t.n}>{f.squad[t.c].map((p) => <option key={p.i} value={p.i}>{p.n}</option>)}</optgroup>)}</select></label><b aria-hidden="true">v</b><label>Bowler<select className="select" value={Y.i} onChange={(e) => pick({ x: X.i, y: e.target.value })}>{f.squad[codes[1 - side]].filter((p) => canBowl(p) || p.i === Y.i).map((p) => <option key={p.i} value={p.i}>{p.n}{p.b ? `, ${BOWL_TYPE_LABELS[p.b].toLowerCase()}` : ""}</option>)}</select></label></div>
    <div className="tiles" style={{ marginBottom: 14 }}>{cell ? <><StatTile label="Runs" value={cell[0]} accent /><StatTile label="Balls" value={cell[1]} /><StatTile label="Dismissals" value={cell[2]} /><StatTile label="Strike rate" value={Math.round((100 * cell[0]) / Math.max(1, cell[1]))} /></> : <p className="scout-note">These two have never met in our {fmt.label} records. Here is how each does against that kind of opponent.</p>}</div>{seq && <Beads s={seq.slice(-120)} />}
    {(dx.error || dy.error) && <p className="scout-note warn">We don't hold enough balls for one of these players to draw every chart.</p>}
    <div className="grid grid-2" style={{ marginTop: 16, minHeight: 640 }}>{px ? <BatSide p={px} Y={Y} f={fmt} /> : <p className="hint">{dx.data || dx.error ? `No ${fmt.label} batting record for ${X.n}.` : "Loading"}</p>}{py ? <BowlSide p={py} X={X} f={fmt} /> : <p className="hint">{dy.data || dy.error ? `No ${fmt.label} bowling record for ${Y.n}.` : "Loading"}</p>}</div>
  </Panel>;
}
function BatSide({ p, Y, f }: { p: Player; Y: Squaddie; f: Fmt }) {
  const same = p.balls.bat.filter((d) => Y.b && p.lookup.get(d.bwl)?.bowl === Y.b), K = kinds(Y.b), wide = p.balls.bat.filter((d) => K.includes(p.lookup.get(d.bwl)?.bowl ?? "")), use = same.length >= 30 ? same : wide.length ? wide : p.balls.bat, a = aggBatting(use), l = same.length >= 30 ? BOWL_TYPE_LABELS[Y.b!].toLowerCase() : wide.length ? (K === PACE_TYPES ? "all pace" : "all spin") : "everyone";
  return <div><h4 className="mini">{p.name} against {l}</h4><p className="scout-note">{a.runs} runs off {a.balls} balls, strike rate {a.sr ?? "–"}, {a.outs ? `out every ${Math.round(a.balls / a.outs)} balls` : "not dismissed"}.{a.balls < 60 && " That is a small sample."}</p><WagonWheel balls={use} batHand={p.meta.bat} title={p.name} compact /><p className="hint" style={{ textAlign: "center", margin: "6px 0 18px" }}><span className="badge badge-modeled">Modelled directions, real runs</span></p><Radar axes={batterRadar(p, f)} name={p.name} /></div>;
}
function BowlSide({ p, X, f }: { p: Player; X: Squaddie; f: Fmt }) {
  const L = X.h ? p.balls.bowl.filter((d) => p.lookup.get(d.bat)?.bat === X.h) : [], use = L.length >= 30 ? L : p.balls.bowl, a = aggBowling(use);
  return <div><h4 className="mini">{p.name} to {use === L ? `${hand(X.h).toLowerCase()}s` : "everyone"}</h4><p className="scout-note">{a.wkts} wickets, {a.econ ?? "–"} an over, {a.wkts ? `a wicket every ${Math.round(a.balls / a.wkts)} balls` : "no wickets"}, {a.dotPct}% dots.{a.balls < 60 && " That is a small sample."}</p><PitchMap balls={use} title={p.name} /><p className="hint" style={{ textAlign: "center", margin: "6px 0 18px" }}><span className="badge badge-modeled">Modelled positions, real outcomes</span></p><Radar axes={bowlerRadar(p, f)} name={p.name} /></div>;
}
