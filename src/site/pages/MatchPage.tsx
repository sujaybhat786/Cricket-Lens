import { useCallback, useMemo, useState } from "react";
import { decode, useData, type MatchDoc } from "../data";
import { A, go } from "../router";
import { Face, Failed, Loading } from "../ui";
import { stateAt, useReplay } from "../match/replay";
import { Deck, MatchFlood } from "../match/Flood";
import { Duels, Phases, RunMix, SeamChart, Stands, Worm } from "../match/Charts";
import { Skyline } from "../match/Skyline";
import { BallByBall, Scorecards } from "../match/Tables";
import { useLight, useTitle, type SetLight } from "../App";

const TABS = [["", "The story"], ["scorecard", "Scorecard"], ["analysis", "Analysis"], ["balls", "Balls"]] as const;
export default function MatchPage({ id, tab = "", setLight }: { id: string; tab?: string; setLight: SetLight }) {
  const { data, error, retry } = useData<MatchDoc>(`m/${id}.json`), light = data?.type === "Test" ? "day" : "night";
  useLight(setLight, data ? light : null); useTitle(data && `${data.teams[0].n} v ${data.teams[1].n}, ${data.no}: ${data.res}`);
  const m = useMemo(() => (data ? decode(data) : null), [data]);
  if (error) return <Failed error={error} retry={retry} what="match" />;
  return m ? <Body key={m.id} m={m} tab={tab} light={light} /> : <Loading what="Loading every ball" />;
}

function Body({ m, tab, light }: { m: ReturnType<typeof decode>; tab: string; light: "day" | "night" }) {
  const r = useReplay(m), s = useMemo(() => stateAt(m, r.pos), [m, r.pos]), [inn, setInn] = useState(0);
  const jump = useCallback((p: number) => { r.seek(p); scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [r.seek]); // eslint-disable-line
  const share = async () => { const d = { title: document.title, url: `https://${location.host}/match/${m.id}` }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.url); setCopied(true); setTimeout(() => setCopied(false), 2000); } } catch { /* closed */ } };
  const [copied, setCopied] = useState(false);
  const key = [...m.ev].sort((a, b) => b[4] - a[4]).slice(0, 14).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const short1 = m.all.length < 60, real = m.I.filter((q) => !q.so), innTabs = <div className="seg" role="group" aria-label="Innings" style={{ marginBottom: 16 }}>{real.map((q, i) => <button key={i} aria-pressed={i === inn} onClick={() => setInn(i)}>{m.teams[q.t].c}{m.type === "Test" ? (real.slice(0, i).some((z) => z.t === q.t) ? " 2nd" : " 1st") : ""}</button>)}</div>;
  return <>
    <h1 className="sr">{m.teams[0].n} v {m.teams[1].n}, {m.no}, {m.venue}. {m.res}</h1>
    <MatchFlood m={m} s={s} r={r} />
    <Deck m={m} s={s} r={r} light={light} />
    <div className="wrap" style={{ paddingTop: 18, display: "flex", gap: 14, alignItems: "center" }}>
      <nav className="seg" aria-label="Match sections" style={{ flex: 1 }}>{TABS.map(([k, l]) => <A key={k} keep to={`/match/${m.id}${k ? "/" + k : ""}`} aria-current={tab === k ? "page" : undefined}>{l}</A>)}</nav>
      <button className="btn q hide-s" onClick={share}>{copied ? "Link copied" : "Share"}</button>
    </div>
    <div className="wrap sec" style={{ paddingTop: 30 }}>
      {tab === "scorecard" ? <Scorecards m={m} pos={r.pos} />
        : tab === "balls" ? <BallByBall m={m} seek={jump} />
        : tab === "analysis" ? <>
          <h2 className="d h2">Round the ground</h2><Skyline m={m} pos={r.pos} light={light} seek={r.seek} />
          <div className="two" style={{ marginTop: 52 }}>
            <section><h2 className="d h3">Runs by over</h2><Worm m={m} pos={r.pos} light={light} seek={jump} /></section>
            {m.type !== "Test" ? <section><h2 className="d h3">Three phases</h2><Phases m={m} pos={r.pos} light={light} seek={jump} /></section> : <section><h2 className="d h3">Biggest stands</h2><Stands m={m} pos={r.pos} light={light} seek={jump} /></section>}
          </div>
          <div style={{ marginTop: 52 }}>{innTabs}<div className="two wide"><section><h2 className="d h3">Who faced whom</h2><Duels m={m} inn={Math.min(inn, real.length - 1)} /></section><section><h2 className="d h3">Where the runs came from</h2><RunMix m={m} inn={Math.min(inn, real.length - 1)} /></section></div></div>
        </>
        : <>
          <div className="two wide">
            <section><h2 className="d h2">{m.prob ? "The swing" : "The lead"}</h2>{short1 ? <p className="note">Only {m.all.length} balls were bowled, so there is not much to chart.</p> : <SeamChart m={m} pos={r.pos} light={light} seek={r.seek} />}
              <p className="mute" style={{ marginTop: 12, fontSize: 14.5 }}>{m.prob ? <>Win probability is our estimate from past matches, not a recorded fact. <A to="/about" style={{ textDecoration: "underline" }}>How it works</A></> : "Runs one side is ahead by, counting every innings so far. We don't estimate win probability in Tests, where a draw is always possible."}</p></section>
            <section><h2 className="d h2">In short</h2>{m.pom?.map((p) => <A key={p.i} className="ld one" to={`/player/${p.i}`}><Face p={p} big /><div><span className="mute">Player of the match</span><br /><b className="d" style={{ fontSize: 25, fontStretch: "105%", lineHeight: 1.1 }}>{p.n}</b></div></A>)}<ul>{m.story.map((x) => <li key={x} style={{ padding: "11px 0", borderTop: "1px solid var(--line)" }}>{x}</li>)}</ul>{m.toss && <p className="mute" style={{ padding: "11px 0", borderTop: "1px solid var(--line)" }}>{m.teams[m.toss[0]].n} won the toss and chose to {m.toss[1]}.</p>}</section>
          </div>
          {key.length > 0 && <section style={{ marginTop: 56 }}><h2 className="d h2">Moments that mattered</h2><div className="moments">{key.map((e, i) => { const b = m.all[m.I[e[0]].start + e[1]]; return <button key={i} className={`mo ${e[2] === "wicket" || e[2] === "collapse" ? "k" : ""} ${r.pos === b.i + 1 && r.pos < r.N ? "now" : ""}`} onClick={() => jump(b.i + 1)}><span className="ov">{m.teams[m.I[e[0]].t].c} {b.ov}.{b.b}</span><span className="tx">{e[3]}</span><span className="nw mute">{e[5] ? `${m.teams[e[5] > 0 ? 0 : 1].c} +${Math.abs(e[5])}` : `${b.tot}/${b.w}`}</span></button>; })}</div></section>}
          {m.type !== "Test" && !short1 && <section style={{ marginTop: 56, maxWidth: 720 }}><h2 className="d h2">Biggest stands</h2><Stands m={m} pos={r.pos} light={light} seek={jump} /></section>}
          <p style={{ marginTop: 40 }}><button className="btn q" onClick={() => go(`/series/${m.sid}`)}>More from {m.event}</button></p>
        </>}
    </div>
  </>;
}
