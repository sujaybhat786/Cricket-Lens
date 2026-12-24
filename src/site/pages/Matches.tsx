import { useState } from "react";
import { useData, type Index } from "../data";
import { Failed, Loading } from "../ui";
import { A } from "../router";
import { useTitle } from "../title";
import { FixtureCard, MatchCard, phase, useNow, Views } from "./parts";

export default function Matches({ sid }: { sid?: string }) {
  const { data: ix, error, retry } = useData<Index>("index.json"), [t, setT] = useState("All"), [g, setG] = useState("all"), [n, setN] = useState(24), now = useNow(30000), S = sid ? ix?.series.find((s) => s.id === sid) : null;
  useTitle(S ? S.name : "Results");
  if (error) return <Failed error={error} retry={retry} what="page" />;
  if (!ix) return <Loading />;
  if (sid && !S) return <Failed error="404" retry={retry} what="series" />;
  const all = ix.matches.filter((c) => (!sid || c.sid === sid) && (sid || t === "All" ? sid || c.type !== "IPL" : c.type === t) && (g === "all" || c.g === g)), fx = ix.fixtures.filter((f) => (sid ? f.sid === sid && (f.result || phase(f, now) !== "over") : f.result && (t === "All" || t === f.type) && (g === "all" || g === f.g)));
  return <div className="wrap page">{S && <A to="/series" className="back">All series</A>}<h1 className="d h1">{S ? S.name : "Results"}</h1>
    {!S && <><Views at="/matches" /><div className="filters"><div className="seg" role="group" aria-label="Format">{["All", "Test", "ODI", "T20I", "IPL"].map((x) => <button key={x} aria-pressed={x === t} onClick={() => { setT(x); setN(24); }}>{x === "All" ? "All" : x === "IPL" ? "IPL 2026" : x}</button>)}</div>{t !== "IPL" && <select className="pick" aria-label="Men or women" value={g} onChange={(e) => { setG(e.target.value); setN(24); }}><option value="all">Men and women</option><option value="m">Men</option><option value="f">Women</option></select>}</div></>}
    {all.length + fx.length ? <div className="cards">{fx.map((f) => <FixtureCard key={f.id} f={f} now={now} />)}{all.slice(0, n).map((c) => <MatchCard key={c.id} c={c} />)}</div> : <p className="note">No matches fit those filters. Try "Men and women".</p>}
    {all.length > n && <p style={{ marginTop: 24 }}><button className="btn q" onClick={() => setN(n + 36)}>Show more</button></p>}
  </div>;
}
