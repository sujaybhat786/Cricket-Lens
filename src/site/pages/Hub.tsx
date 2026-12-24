import { useMemo, useState } from "react";
import { day, gender, score, span, useData, type Card, type Index, type Series } from "../data";
import { Failed, Loading } from "../ui";
import { A } from "../router";
import { useTitle } from "../title";
import { Mini } from "../match/Flag";

const Line = ({ c }: { c: Card }) => <li><A to={`/match/${c.id}`} aria-label={`${c.teams[0].n} v ${c.teams[1].n}, ${c.no}, ${day(c.end)}. ${c.res}`}><span className="when"><b>{c.no}</b>{day(c.end)}</span><span className="what">{([0, 1] as const).map((t) => <b key={t} className={c.win === t ? "won" : ""}><Mini c={c.teams[t].c} />{c.teams[t].c} {c.sc.filter((x) => x[0] === t).map((x) => score(x[1], x[2], x[4])).join(" & ") || "–"}</b>)}<small>{c.res}</small></span></A></li>;
const words = (c: Card) => `${c.teams.map((t) => `${t.n} ${t.c}`).join(" ")} ${c.event} ${c.no} ${c.city} ${c.venue} ${c.type} ${gender(c)} ${day(c.end)} ${c.pom?.map((p) => p.n).join(" ") ?? ""}`.toLowerCase();

/** Match Lab's front door: every match we hold, by series, the ones people are following first. */
export default function Hub() {
  useTitle("Match Lab"); const { data: ix, error, retry } = useData<Index>("index.json"), [q, setQ] = useState(""), [t, setT] = useState("All"), [g, setG] = useState("all");
  const S = useMemo(() => { if (!ix) return []; const on = (s: Series) => ix.fixtures.some((f) => f.sid === s.id && !f.result); return [...ix.series].sort((a, b) => Number(on(b)) - Number(on(a)) || b.to.localeCompare(a.to)).map((s) => ({ s, on: on(s), L: ix.matches.filter((c) => c.sid === s.id) })); }, [ix]);
  if (error) return <Failed error={error} retry={retry} what="page" />; if (!ix) return <Loading />;
  const W = q.toLowerCase().split(/[\s,]+/).filter((w) => w && w !== "v" && w !== "vs"), shown = S.map((x) => ({ ...x, L: x.L.filter((c) => (t === "All" || c.type === t) && (g === "all" || c.g === g) && (!W.length || (words(c), W.every((w) => words(c).includes(w))))) })).filter((x) => x.L.length), n = shown.reduce((a, x) => a + x.L.length, 0), narrow = W.length > 0;
  return <div className="wrap page hub"><h1 className="d h1">Match Lab</h1><p className="lede">Pick any of {ix.matches.length} matches and take it apart: replay every ball, see where the runs came from and who won each battle.</p>
    <div className="hubbar"><input type="search" className="find" placeholder="Search teams, grounds, players" aria-label="Search matches" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="seg" role="group" aria-label="Format">{["All", "Test", "ODI", "T20I", "IPL"].map((x) => <button key={x} aria-pressed={x === t} onClick={() => setT(x)}>{x}</button>)}</div>
      <select className="pick" aria-label="Men or women" value={g} onChange={(e) => setG(e.target.value)}><option value="all">Men and women</option><option value="m">Men</option><option value="f">Women</option></select></div>
    <p className="sr" aria-live="polite">{n} matches</p>
    {n ? <div className="hubs">{shown.map(({ s, on, L }, i) => <details key={s.id + narrow + t + g} open={narrow || i < 4}><summary><span className="flags">{Object.keys(s.teams).slice(0, 2).map((c) => <Mini key={c} c={c} />)}</span><span><b>{s.name}</b><small>{L.length} match{L.length === 1 ? "" : "es"}, {on ? "more to come" : span(s.from, s.to)}</small></span></summary><ul>{L.map((c) => <Line key={c.id} c={c} />)}</ul></details>)}</div> : <p className="note">No matches fit that. Try a team name such as India, or a ground such as Perth.</p>}
  </div>;
}
