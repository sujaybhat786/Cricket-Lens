import { useState } from "react";
import { useData, type Index } from "../data";
import { Failed, Loading } from "../ui";
import { FixtureRow, MatchCard, phase, useNow } from "./parts";
import { useLight, type SetLight } from "../App";

export default function Matches({ setLight, sid }: { setLight: SetLight; sid?: string }) {
  useLight(setLight, "night");
  const { data: ix, error, retry } = useData<Index>("index.json"), [t, setT] = useState("All"), [g, setG] = useState("all"), [n, setN] = useState(24), now = useNow(30000);
  if (error) return <Failed error={error} retry={retry} what="page" />;
  if (!ix) return <Loading />;
  const S = sid ? ix.series.find((s) => s.id === sid) : null;
  if (sid && !S) return <Failed error="404" retry={retry} what="series" />;
  const all = ix.matches.filter((c) => (!sid || c.sid === sid) && (sid || t === "All" ? sid || c.type !== "IPL" || t === "IPL" : c.type === t) && (g === "all" || c.g === g)), fx = ix.fixtures.filter((f) => f.sid === sid && (f.result || phase(f, now) !== "over"));
  return <div className="wrap sec"><h1 className="d h2" style={{ fontSize: "clamp(34px, 6vw, 78px)" }}>{S ? S.name : "Matches"}</h1>
    {!S && <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginBottom: 26 }}><div className="seg" role="group" aria-label="Format">{["All", "Test", "ODI", "T20I", "IPL"].map((x) => <button key={x} aria-pressed={x === t} onClick={() => { setT(x); setN(24); }}>{x === "All" ? "All internationals" : x === "IPL" ? "IPL 2026" : x}</button>)}</div>{t !== "IPL" && <div className="seg" role="group" aria-label="Men or women">{[["all", "Everyone"], ["m", "Men"], ["f", "Women"]].map(([k, l]) => <button key={k} aria-pressed={k === g} onClick={() => { setG(k); setN(24); }}>{l}</button>)}</div>}</div>}
    {fx.length > 0 && <ul style={{ marginBottom: 34 }}>{fx.map((f) => <FixtureRow key={f.id} f={f} now={now} />)}</ul>}
    {all.length ? <div className="cards">{all.slice(0, n).map((c) => <MatchCard key={c.id} c={c} />)}</div> : <p className="note">No matches fit those filters. Try "Everyone".</p>}
    {all.length > n && <p style={{ marginTop: 24 }}><button className="btn q" onClick={() => setN(n + 36)}>Show more</button></p>}
  </div>;
}
