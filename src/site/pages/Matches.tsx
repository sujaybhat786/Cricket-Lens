import { useMemo, useState } from "react";
import { useData, type Index } from "../data";
import { Failed, Loading } from "../ui";
import { A } from "../router";
import { useTitle } from "../title";
import { isFixture, useLive } from "../live";
import { fixtures, recent } from "../results";
import { Pick, SEXES } from "../Pick";
import { DoneCard, FixtureCard, Head, LiveCard, phase, useNow, Views } from "./parts";

/** Every result, or everything in one series: what is on, what is coming and what has happened. */
export default function Matches({ sid }: { sid?: string }) {
  const { data: ix, error, retry } = useData<Index>("index.json"), [t, setT] = useState("All"), [g, setG] = useState("all"), [n, setN] = useState(12), now = useNow(sid ? 1000 : 30000), L = useLive(60), S = sid ? ix?.series.find((s) => s.id === sid) : null;
  const done = useMemo(() => (ix ? recent(ix, L.all) : []), [ix, L.all]);
  useTitle(S ? S.name : "Results");
  if (error) return <Failed error={error} retry={retry} what="page" />;
  if (!ix) return <Loading />;
  if (sid && !S) return <Failed error="404" retry={retry} what="series" />;
  const all = done.filter((d) => (sid ? d.sid === sid : (t === "All" ? d.type !== "IPL" : d.type === t) && (g === "all" || d.g === g))), next = sid ? fixtures(ix, L.all).filter((f) => f.sid === sid && !f.result).sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date)) : [], late = next.filter((f) => phase(f, now) === "over"), soon = next.filter((f) => !late.includes(f));
  const card = (f: (typeof next)[0]) => { const m = L.now.find((x) => isFixture(x, f)); return m ? <LiveCard key={f.id} m={m} ix={ix} /> : <FixtureCard key={f.id} f={f} now={now} />; };
  return <div className="wrap page">{S && <A to="/series" className="back">All series</A>}<h1 className="d h1">{S ? S.name : "Results"}</h1>
    {!S && <><Views at="/matches" /><div className="filters"><div className="seg" role="group" aria-label="Format">{["All", "Test", "ODI", "T20I", "IPL"].map((x) => <button key={x} aria-pressed={x === t} onClick={() => { setT(x); setN(12); }}>{x === "IPL" ? "IPL 2026" : x}</button>)}</div>{t !== "IPL" && <Pick label="Men or women" value={g} onChange={(v) => { setG(v); setN(12); }} options={SEXES} />}</div></>}
    {soon.length > 0 && <section className="sec"><Head t="Still to come" /><div className="cards">{soon.map(card)}</div></section>}
    {soon.length > 0 && all.length + late.length > 0 && <div style={{ paddingTop: 34 }}><Head t="Results" /></div>}
    {all.length + late.length ? <div className="cards">{late.map(card)}{all.slice(0, n).map((d) => <DoneCard key={d.id} d={d} />)}</div> : !soon.length && <p className="note">No matches fit those filters. Try "Men and women".</p>}
    {all.length > n && <p style={{ marginTop: 24 }}><button className="btn q" onClick={() => setN(n + 24)}>Show more</button></p>}
  </div>;
}
