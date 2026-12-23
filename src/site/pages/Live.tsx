import { useEffect, useState } from "react";
import { get, overs, score, useData, type Index } from "../data";
import { LIVE, useLive, type LiveMatch } from "../live";
import { probFirst, type Model } from "../winprob";
import { kits } from "../teams";
import { Failed, Loading } from "../ui";
import { Flood } from "../match/Flood";
import { FixtureRow, LiveRow, phase, useNow } from "./parts";
import { useLight, useTitle, type SetLight } from "../App";


export function LiveList({ setLight }: { setLight: SetLight }) {
  useLight(setLight, "night"); useTitle("Live cricket");
  const L = useLive<{ matches: LiveMatch[] }>(), ix = useData<Index>("index.json"), now = useNow();
  const on = L.data?.matches.filter((m) => m.started && !m.ended) ?? [], fx = ix.data?.fixtures.filter((f) => !f.result && phase(f, now) !== "over") ?? [];
  return <div className="wrap sec"><h1 className="d h2" style={{ fontSize: "clamp(34px, 6vw, 78px)" }}>Live</h1>
    {on.length ? <ul>{on.map((m) => <LiveRow key={m.id} m={m} />)}</ul> : <p className="note">{!LIVE ? "Live scores aren't switched on yet. Results and full replays appear here soon after each match." : L.bad && !L.data ? "Live scores aren't loading right now. We'll keep trying." : L.data ? "Nothing is being played right now." : "Checking for live matches."}</p>}
    <h2 className="d h2" style={{ marginTop: 56 }}>Coming up</h2><ul>{fx.map((f) => <FixtureRow key={f.id} f={f} now={now} />)}</ul></div>;
}

export function LivePage({ id, setLight }: { id: string; setLight: SetLight }) {
  const L = useLive<{ match: LiveMatch }>(`?id=${encodeURIComponent(id)}`), m = L.data?.match, [M, setM] = useState<Record<string, Model>>();
  useEffect(() => { void get<Record<string, Model>>("wp.json").then(setM, () => {}); }, []);
  useLight(setLight, m?.type === "Test" ? "day" : "night"); useTitle(m && `Live: ${m.teams[0].n} v ${m.teams[1].n}`);
  if (!LIVE || (L.bad && !m)) return <Failed error={LIVE ? "x" : "404"} retry={() => location.reload()} what="live match" />;
  if (!m) return <Loading what="Getting the score" />;
  const cur = m.sc.at(-1), first = m.sc[0], test = m.type === "Test", mod = M?.[m.type === "IPL" ? "ipl" : `${m.type === "ODI" ? "odi" : "t20i"}_${m.g}`];
  const lead = m.sc.reduce((s, x) => s + (x.t ? -1 : 1) * x.r, 0), pf = !test && mod && cur && m.sc.length <= 2 ? probFirst(mod, m.sc.length === 2, cur.n, cur.r, cur.w, first.r + 1) * 100 : 50, p = first?.t ? 100 - pf : pf, split = test ? 50 + 50 * Math.tanh(lead / 230) : p;
  const need = !test && m.sc.length === 2 && mod ? first.r + 1 - cur!.r : 0, left = mod && cur ? mod.max - cur.n : 0, rr = cur?.n ? (cur.r / cur.n) * 6 : 0;
  return <>
    <Flood k={kits(m.teams[0].c, m.teams[1].c)} split={Math.max(13, Math.min(87, split))} label={test ? (lead ? `${m.teams[lead > 0 ? 0 : 1].c} +${Math.abs(lead)}` : "Level") : mod && cur ? `${m.teams[p >= 50 ? 0 : 1].c} ${Math.round(Math.max(p, 100 - p))}%` : "v"} minHeight="clamp(330px, 50vh, 560px)">
      <div className="meta"><span>{m.ended ? "Finished" : "Live"}, {m.type}</span><span className="r">{m.venue}</span></div>
      <div className="pair">{[0, 1].map((t) => { const S = m.sc.filter((x) => x.t === t), z = S.at(-1); return <div key={t} className={`tm ${cur?.t === t ? "on" : ""}`}><span className="code d">{m.teams[t].c}</span>{test && <span className="past d">{S.slice(0, -1).map((x) => score(x.r, x.w)).join(" & ")}{S.length > 1 ? " &" : ""}</span>}<span className="big d">{z ? <>{z.r}<small>{z.w < 10 ? `/${z.w}` : ""}</small></> : "–"}</span><span className="ovs">{z ? `${overs(z.n)} overs` : "yet to bat"}</span></div>; })}</div>
    </Flood>
    <div className="deck"><div className="wrap">
      <div className="call"><span>{m.status}</span><span className="rt">{need > 0 && left > 0 ? `Need ${need} from ${left}, ${((need / left) * 6).toFixed(1)} an over` : cur ? `${rr.toFixed(2)} an over` : ""}</span></div>
    </div></div>
    <div className="wrap sec"><p className="mute" style={{ marginBottom: 28 }}>Scores by CricketData.org, about a minute behind play. Updated {L.at ? new Date(L.at).toLocaleTimeString() : "just now"}.{L.bad ? " The last update failed, so this may be behind." : ""}{!test && " Win probability is our estimate."}</p>
      {m.inn.map((q, i) => <section key={i} style={{ marginBottom: 48 }}><h2 className="d h2">{m.teams[q.t].n}</h2><div className="two wide"><table className="t"><thead><tr>{["Batter", "R", "B", "4s", "6s", "SR"].map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{q.bat.map((b, j) => <tr key={j}><td><b>{b.n}</b><span className="how">{b.out}</span></td><td><b>{b.r}</b></td><td>{b.b}</td><td>{b.f}</td><td>{b.s}</td><td>{b.b ? ((b.r / b.b) * 100).toFixed(0) : "–"}</td></tr>)}</tbody></table><table className="t"><thead><tr>{["Bowler", "O", "M", "R", "W", "Econ"].map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{q.bowl.map((b, j) => <tr key={j}><td><b>{b.n}</b></td><td>{overs(b.n2)}</td><td>{b.m}</td><td>{b.r}</td><td><b>{b.w}</b></td><td>{b.n2 ? ((b.r / b.n2) * 6).toFixed(1) : "–"}</td></tr>)}</tbody></table></div></section>)}</div>
  </>;
}
