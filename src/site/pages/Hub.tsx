import { useMemo, useState } from "react";
import { day, span, useData, type Index, type Series } from "../data";
import { Failed, Loading } from "../ui";
import { A } from "../router";
import { useTitle } from "../title";
import { Mini } from "../match/Flag";
import { useLive } from "../live";
import { fixtures, recent, type Done } from "../results";
import { Pick, SEXES } from "../Pick";
import { DoneCard, Head, Rail } from "./parts";

const total = (s: Done["sides"][0]) => [s.past, s.sc].filter(Boolean).join(" & ") || "–";
const Line = ({ d }: { d: Done }) => <li><A to={d.to} aria-label={`${d.teams[0].n} v ${d.teams[1].n}, ${d.no}, ${day(d.end)}. ${d.res}`}><span className="when"><b>{d.no}</b>{day(d.end)}</span><span className="what">{([0, 1] as const).map((t) => <b key={t} className={d.win === t ? "won" : ""}><Mini c={d.teams[t].c} />{d.teams[t].c} {total(d.sides[t])}</b>)}<small>{d.res}{!d.full && ". Scorecard only for now"}</small></span></A></li>;
const words = (d: Done) => `${d.teams.map((t) => `${t.n} ${t.c}`).join(" ")} ${d.event} ${d.no} ${d.city} ${d.venue} ${d.type} ${d.g === "f" ? "women" : "men"} ${day(d.end)} ${d.pom ?? ""}`.toLowerCase();

/** A series: its name opens its page, the arrow folds its matches away. */
function Group({ s, on, L, open }: { s: Series; on: boolean; L: Done[]; open: boolean }) {
  const [is, set] = useState(open);
  return <section className={`hs ${is ? "open" : ""}`}><header><A to={`/series/${s.id}`}><span className="flags">{Object.keys(s.teams).slice(0, 2).map((c) => <Mini key={c} c={c} />)}</span><span><b>{s.name}</b><small>{L.length} match{L.length === 1 ? "" : "es"}, {on ? "more to come" : span(s.from, s.to)}</small></span></A><button aria-expanded={is} aria-label={`${is ? "Hide" : "Show"} the matches in ${s.name}`} onClick={() => set(!is)}><svg viewBox="0 0 12 8" width="14" height="10" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M1 1.500l5 5 5-5" /></svg></button></header>{is && <ul>{L.map((d) => <Line key={d.id} d={d} />)}</ul>}</section>;
}

/** Match Lab's front door: the latest matches in a row, then every match we hold, by series, the ones people are following first. */
export default function Hub() {
  useTitle("Match Lab"); const { data: ix, error, retry } = useData<Index>("index.json"), live = useLive(120).all, [q, setQ] = useState(""), [t, setT] = useState("All"), [g, setG] = useState("all");
  const all = useMemo(() => (ix ? recent(ix, live) : []), [ix, live]), S = useMemo(() => { if (!ix) return []; const F = fixtures(ix, live), on = (s: Series) => F.some((f) => f.sid === s.id && !f.result); return [...ix.series].sort((a, b) => Number(on(b)) - Number(on(a)) || b.to.localeCompare(a.to)).map((s) => ({ s, on: on(s), L: all.filter((d) => d.sid === s.id) })); }, [ix, live, all]);
  const row = useMemo(() => all.filter((d) => d.type !== "IPL").slice(0, 40).map((d) => <DoneCard key={d.id} d={d} />), [all]);
  if (error) return <Failed error={error} retry={retry} what="page" />; if (!ix) return <Loading />;
  const W = q.toLowerCase().split(/[\s,]+/).filter((w) => w && w !== "v" && w !== "vs"), shown = S.map((x) => ({ ...x, L: x.L.filter((d) => (t === "All" || d.type === t) && (g === "all" || d.g === g) && (!W.length || W.every((w) => words(d).includes(w)))) })).filter((x) => x.L.length), n = shown.reduce((a, x) => a + x.L.length, 0), narrow = W.length > 0;
  return <><div className="wrap page hubtop"><h1 className="d h1">Match Lab</h1><p className="lede">Pick any of {ix.matches.length} matches and take it apart: replay every ball, see where the runs came from and who won each battle.</p><Head t="Recent matches" to="/matches" more="All results" /></div>
    <Rail label="Recent matches">{row}</Rail>
    <div className="wrap page hub"><Head t="By series" to="/series" more="All series" />
    <div className="hubbar"><input type="search" className="find" placeholder="Search teams, grounds, players" aria-label="Search matches" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="seg" role="group" aria-label="Format">{["All", "Test", "ODI", "T20I", "IPL"].map((x) => <button key={x} aria-pressed={x === t} onClick={() => setT(x)}>{x}</button>)}</div>
      <Pick label="Men or women" value={g} onChange={setG} options={SEXES} /></div>
    <p className="sr" aria-live="polite">{n} matches</p>
    {n ? <div className="hubs">{shown.map(({ s, on, L }, i) => <Group key={s.id + narrow + t + g} s={s} on={on} L={L} open={narrow || i < 4} />)}</div> : <p className="note">No matches fit that. Try a team name such as India, or a ground such as Perth.</p>}
  </div></>;
}
