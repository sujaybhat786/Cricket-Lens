import { useMemo, useState } from "react";
import { decode, useData, type Index, type MatchDoc } from "../data";
import { Failed, Loading } from "../ui";
import { A } from "../router";
import { stateAt, useReplay } from "../match/replay";
import { MatchFlood, Strip } from "../match/Flood";
import { useLive, type LiveMatch } from "../live";
import { countdown, FixtureRow, Leaders, LiveRow, local, MatchCard, phase, useNow } from "./parts";
import { day, type Fixture, type Match } from "../data";
import type { SetLight } from "../App";
import { useLight } from "../App";

function Hero({ m, next, now, light }: { m: Match; next?: Fixture; now: number; light: "day" | "night" }) {
  const r = useReplay(m), s = useMemo(() => stateAt(m, r.pos), [m, r.pos]), p = next && phase(next, now);
  return <>
    <A to={`/match/${m.id}`} aria-label={`${m.teams[0].n} v ${m.teams[1].n}, ${m.res}. Open the match`}><MatchFlood m={m} s={s} r={r} /></A>
    <div className="deck"><div className="wrap" style={{ paddingBlock: "14px 18px" }}>
      <Strip m={m} r={r} light={light} />
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
        <button className="btn" onClick={r.toggle}>{r.playing ? "Pause" : r.pos >= r.N || r.intro ? "Watch it back in a minute" : "Play on"}</button>
        <A className="btn q" to={`/match/${m.id}`}>Open the match</A>
        {next && <A to={`/preview/${next.id}`} style={{ marginLeft: "auto" }} className="r"><span className="mute">Next: {next.no}, {next.city}, {day(next.start ?? next.date)}{next.start ? `, ${local(next)}` : ""}</span><br /><b className="d" style={{ fontSize: 24 }}>{p === "soon" ? (next.start ? `Starts in ${countdown(Date.parse(next.start) - now)}` : "See the preview") : "Being played now"}</b></A>}
      </div>
    </div></div>
  </>;
}

export default function Home({ setLight }: { setLight: SetLight }) {
  const { data: ix, error, retry } = useData<Index>("index.json"), now = useNow();
  const [pick, setPick] = useState(0), [g, setG] = useState<"m" | "f">("m");
  const L = useLive<{ matches: LiveMatch[] }>();
  // The series still being played, soonest next match first.
  const heads = useMemo(() => {
    if (!ix) return [];
    const T = Date.now(), out: { sid: string; name: string; next?: Fixture; last: string; type: string; w: string }[] = [];
    for (const f of [...ix.fixtures].sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date))) {
      if (out.some((o) => o.sid === f.sid)) continue;
      const last = ix.matches.find((c) => c.sid === f.sid), next = ix.fixtures.filter((x) => x.sid === f.sid && !x.result && phase(x, T) !== "over").sort((a, b) => a.date.localeCompare(b.date))[0];
      if (last && next) out.push({ sid: f.sid, name: next.teams.map((t) => t.c).join(" v "), next, last: last.id, type: last.type, w: next.start ?? next.date });
    }
    if (!out.length && ix.matches[0]) out.push({ sid: ix.matches[0].sid, name: ix.matches[0].teams.map((t) => t.c).join(" v "), last: ix.matches[0].id, type: ix.matches[0].type, w: "" });
    return out.sort((a, b) => a.w.localeCompare(b.w)).slice(0, 4);
  }, [ix]);
  const h = heads[pick], doc = useData<MatchDoc>(h ? `m/${h.last}.json` : null), m = useMemo(() => (doc.data ? decode(doc.data) : null), [doc.data]);
  const light = h?.type === "Test" ? "day" : "night"; useLight(setLight, light);
  if (error) return <Failed error={error} retry={retry} what="page" />;
  if (!ix || !h) return <Loading what="Loading the scoreboard" />;
  const liveNow = L.data?.matches.filter((x) => x.started && !x.ended) ?? [];
  const upcoming = ix.fixtures.filter((f) => !f.result && phase(f, now) !== "over").sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date));
  const big = new Set(heads.map((x) => x.sid)), three = ix.matches.filter((c) => big.has(c.sid)).slice(0, 9), recent = ix.matches.filter((c) => c.type !== "IPL" && !big.has(c.sid)).slice(0, 9), pend = ix.fixtures.filter((f) => f.result);
  return <>
    <h1 className="sr">CricLens: every ball of international cricket, replayed</h1>
    <div className="wrap" style={{ paddingBlock: 10 }}><div className="seg" role="group" aria-label="Series">{heads.map((x, i) => <button key={x.sid} aria-pressed={i === pick} onClick={() => setPick(i)}>{x.name}</button>)}</div></div>
    {m && m.id === h.last ? <Hero key={m.id} m={m} next={h.next} now={now} light={light} /> : doc.error ? <Failed error={doc.error} retry={doc.retry} what="match" /> : <div style={{ minHeight: 560 }}><Loading what="Loading the match" /></div>}
    {liveNow.length > 0 && <section className="sec wrap"><h2 className="d h2">Live now</h2><ul>{liveNow.map((x) => <LiveRow key={x.id} m={x} />)}</ul></section>}
    <section className="sec wrap"><h2 className="d h2">Coming up</h2><ul>{upcoming.slice(0, 6).map((f) => <FixtureRow key={f.id} f={f} now={now} />)}</ul></section>
    <section className="sec wrap"><h2 className="d h2">{heads.length === 3 ? "The big three series" : "The big series"}</h2>
      {pend.length > 0 && <ul style={{ marginBottom: 26 }}>{pend.map((f) => <FixtureRow key={f.id} f={f} now={now} />)}</ul>}
      <div className="cards">{three.map((c) => <MatchCard key={c.id} c={c} />)}</div></section>
    <section className="sec wrap"><h2 className="d h2">Also just finished</h2><div className="cards">{recent.map((c) => <MatchCard key={c.id} c={c} />)}</div><p style={{ marginTop: 22 }}><A className="btn q" to="/matches">All {ix.matches.length} matches</A></p></section>
    <section className="sec wrap"><div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", gap: 16, flexWrap: "wrap" }}><div><h2 className="d h2" style={{ marginBottom: 6 }}>Who's running hot</h2><p className="lede" style={{ marginBottom: 24 }}>Internationals between full members since 1 October 2026.</p></div>
      <div className="seg" role="group" aria-label="Competition"><button aria-pressed={g === "m"} onClick={() => setG("m")}>Men</button><button aria-pressed={g === "f"} onClick={() => setG("f")}>Women</button></div></div>
      <div className="lead"><Leaders t="Most runs" L={ix.leaders[g].runs} /><Leaders t="Most wickets" L={ix.leaders[g].wkts} /><Leaders t="Most sixes" L={ix.leaders[g].sixes} /></div></section>
  </>;
}
