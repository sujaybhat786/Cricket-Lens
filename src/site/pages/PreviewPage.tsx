import { day, dayYear, useData, type Preview } from "../data";
import { A } from "../router";
import { kits } from "../teams";
import { Chip, Face, Failed, Loading } from "../ui";
import { Flood } from "../match/Flood";
import { countdown, local, phase, useNow } from "./parts";
import { useLight, useTitle, type SetLight } from "../App";

export default function PreviewPage({ id, setLight }: { id: string; setLight: SetLight }) {
  const { data: f, error, retry } = useData<Preview>(`f/${id}.json`), now = useNow();
  useLight(setLight, f ? (f.type === "Test" ? "day" : "night") : null); useTitle(f && `${f.teams[0].n} v ${f.teams[1].n}, ${f.no}: ${f.result ?? "preview"}`);
  if (error) return <Failed error={error} retry={retry} what="fixture" />;
  if (!f) return <Loading />;
  const p = phase(f, now), [a, b] = f.teams, H = f.h2h, dec = H.w[0] + H.w[1], split = dec ? Math.max(34, Math.min(66, (H.w[0] / dec) * 100)) : 50;
  const big = p === "soon" ? (f.start ? countdown(Date.parse(f.start) - now) : dayYear(f.date)) : "";
  return <>
    <Flood k={kits(a.c, b.c)} split={split} label="v" minHeight="clamp(240px, 36vh, 400px)">
      <div className="meta"><span>{f.no}<span className="hide-s">, {f.event}</span></span><span className="r"><span className="hide-s">{f.venue}, </span>{f.city}</span></div>
      <div className="pair">{[a, b].map((t) => <div className="tm on" key={t.c}><span className="big d" style={{ fontSize: "clamp(48px, 13cqw, 190px)" }}>{t.c}</span></div>)}</div>
    </Flood>
    <div className="deck"><div className="wrap" style={{ paddingBlock: 22 }}><p className="d" style={{ fontSize: "clamp(28px, 5vw, 62px)", fontStretch: "118%" }}>{p === "result" ? f.result : big ? (f.start ? `Starts in ${big}` : big) : p === "on" ? "Being played now" : "Finished"}</p>
      <p className="mute" style={{ marginTop: 10 }}>{p === "soon" ? `${day(f.start ?? f.date)}, ${local(f)}${f.start ? " your time" : ""}` : p === "result" ? `${a.c} ${f.scores![0]}, ${b.c} ${f.scores![1]}. Player of the match: ${f.pom}.` : "The ball-by-ball record usually arrives a day or two after the match."}</p></div></div>
    <div className="wrap sec">
      {p === "result" && <p className="note" style={{ marginBottom: 40 }}>The result is confirmed. The full replay appears here once the ball-by-ball record is published, usually within a few days.</p>}
      <div className="two">
        <section><h1 className="d h2">{a.n} v {b.n}</h1><p className="lede">{H.n ? <>In {H.n} {f.type}s in our records since {H.since}, {a.n} have won {H.w[0]} and {b.n} {H.w[1]}{H.n - dec ? `, with ${H.n - dec} drawn, tied or unfinished` : ""}. </> : `These two have no earlier ${f.type}s in our records. `}{f.ground.n ? <>At this ground we have {f.ground.n} {f.type}{f.ground.n === 1 ? "" : "s"} since {f.ground.since}: the average first innings is {f.ground.avg}, and the side batting first won {f.ground.first}.</> : <>We have no earlier men's {f.type}s at this ground.</>}{f.ground.n > 0 && f.ground.n < 5 && " That's a small sample."}</p>
          <h2 className="d h3" style={{ marginTop: 34 }}>Last meetings</h2><ul>{H.last.map((x) => { const row = <span style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "11px 0", borderTop: "1px solid var(--line)" }}><span className={x.id ? "un" : ""}>{x.res}</span><span className="mute nw">{x.city}, {day(x.date)} {x.date.slice(0, 4)}</span></span>; return <li key={x.date + x.res}>{x.id ? <A to={`/match/${x.id}`}>{row}</A> : row}</li>; })}</ul></section>
        <section><h2 className="d h2">Duels to watch</h2>{f.duels.length ? f.duels.map(([x, y, c, d, r, n, w], i) => <div key={i} style={{ display: "grid", gridTemplateColumns: "44px 1fr 44px", gap: 14, alignItems: "center", padding: "12px 0", borderTop: "1px solid var(--line)" }}><Face p={x} /><div style={{ textAlign: "center" }}><b><A to={`/player/${x.i}`}>{x.n}</A></b> <span className="mute">{c} v {d}</span> <b><A to={`/player/${y.i}`}>{y.n}</A></b><br /><span className="d" style={{ fontSize: 21 }}>{r} runs, {n} balls, {w} out</span></div><Face p={y} /></div>) : <p className="note">None of these players have faced each other often enough to compare.</p>}
          <p className="mute" style={{ fontSize: 14.5, marginTop: 12 }}>{f.type === "T20" || f.type === "T20I" ? "T20 internationals between full members, and the IPL." : `Men's ${f.type}s between full members.`} {f.announced ? "From the announced squads." : "Based on each side's most recent XI. Teams may change."}</p></section>
      </div>
      <h2 className="d h2" style={{ marginTop: 60 }}>Form and squads</h2><div className="two">{[a, b].map((t) => <section key={t.c}><h3 className="d h3"><Chip c={t.c} />{t.n}</h3><div style={{ display: "flex", gap: 8, marginBottom: 18, flexWrap: "wrap" }}>{f.form[t.c].map(([mid, r, o, d]) => { const e = <><b>{r === "W" ? "Won" : r === "L" ? "Lost" : r === "D" ? "Drew" : "No result"}</b> <span className="mute">v {o}</span></>; const s = { background: "var(--raise)", borderRadius: 8, padding: "8px 12px", fontSize: 14.5 }; return mid ? <A key={d} to={`/match/${mid}`} style={s}>{e}</A> : <span key={d} style={s}>{e}</span>; })}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "10px 18px" }}>{f.squad[t.c].map((x) => <A key={x.i} className="ply" to={`/player/${x.i}`}><Face p={x} /><div><b>{x.n}</b></div></A>)}</div></section>)}</div>
    </div>
  </>;
}
