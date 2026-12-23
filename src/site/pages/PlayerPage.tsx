import { useState } from "react";
import { day, overs, useData, type PlayerDoc } from "../data";
import { A } from "../router";
import { kit } from "../teams";
import { Failed, Loading } from "../ui";
import { useLight, useTitle, type SetLight } from "../App";

const CODES: Record<string, string> = { India: "IND", Australia: "AUS", England: "ENG", "South Africa": "SA", "New Zealand": "NZ", "West Indies": "WI", Pakistan: "PAK", "Sri Lanka": "SL", Bangladesh: "BAN", Afghanistan: "AFG", Ireland: "IRE", Zimbabwe: "ZIM", "Chennai Super Kings": "CSK", "Delhi Capitals": "DC", "Gujarat Titans": "GT", "Kolkata Knight Riders": "KKR", "Lucknow Super Giants": "LSG", "Mumbai Indians": "MI", "Punjab Kings": "PBKS", "Rajasthan Royals": "RR", "Royal Challengers Bengaluru": "RCB", "Sunrisers Hyderabad": "SRH" };
export default function PlayerPage({ id, setLight }: { id: string; setLight: SetLight }) {
  const { data: p, error, retry } = useData<PlayerDoc>(`p/${id}.json`), [k, setK] = useState<"bat" | "bowl" | null>(null);
  useLight(setLight, "night"); useTitle(p && `${p.n}, ${p.team}: record, form and duels`);
  if (error) return <Failed error={error} retry={retry} what="player" />;
  if (!p) return <Loading />;
  const K = kit(CODES[p.team] ?? ""), F = ["Test", "ODI", "T20I", "IPL"].filter((f) => p.rec[f]), balls = F.reduce((s, f) => s + p.rec[f].bb, 0), runs = F.reduce((s, f) => s + p.rec[f].b, 0), mode = k ?? (balls > runs * 1.2 ? "bowl" : "bat"), form = p.form[mode], M = Math.max(...form.map((x) => +x[2]), mode === "bat" ? 50 : 3), W = p.n.split(" ");
  const d2 = (n: number, d: number, x = 1) => (d ? (n / d).toFixed(x) : "–");
  return <>
    <header style={{ background: K.fill, color: K.ink, overflow: "hidden" }}><div className="wrap" style={{ display: "flex", alignItems: "end", gap: "clamp(18px, 4vw, 56px)", minHeight: 300, paddingTop: 36 }}>
      {p.k && <img src={`/p/${p.i}.webp`} alt={`Portrait of ${p.n}`} width={320} height={400} style={{ width: "clamp(120px, 24vw, 300px)", height: "auto", display: "block", borderRadius: "14px 14px 0 0", flex: "none" }} />}
      <div style={{ paddingBottom: 30, minWidth: 0 }}><p style={{ fontWeight: 600, marginBottom: 12 }}>{p.team}</p><h1 className="d" style={{ fontSize: "clamp(32px, 8.4vw, 124px)", fontWeight: 900, fontStretch: W.at(-1)!.length > 9 ? "72%" : "92%", overflowWrap: "anywhere" }}><span style={{ display: "block", fontSize: ".42em", fontWeight: 700, fontStretch: "110%", marginBottom: 6 }}>{W.slice(0, -1).join(" ")}</span>{W.at(-1)}</h1></div>
    </div></header>
    <div className="wrap sec">
      <p className="lede" style={{ marginBottom: 26 }}>Counted ball by ball from matches between full members, plus the IPL. Career totals elsewhere can be higher, because they include matches our records don't cover.</p>
      <div className="two">
        <section><h2 className="d h3">Batting</h2><div className="scroll"><table className="t"><thead><tr>{["", "M", "Runs", "HS", "Avg", "SR", "50", "100"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{F.map((f) => { const r = p.rec[f]; return <tr key={f}><td><b>{f}</b></td><td>{r.m}</td><td><b>{r.r}</b></td><td>{r.i ? `${r.h[0]}${r.h[1] ? "*" : ""}` : "–"}</td><td>{d2(r.r, r.o)}</td><td>{d2(r.r * 100, r.b)}</td><td>{r["50"]}</td><td>{r["100"]}</td></tr>; })}</tbody></table></div></section>
        {balls > 0 && <section><h2 className="d h3">Bowling</h2><div className="scroll"><table className="t"><thead><tr>{["", "Overs", "Wkts", "Best", "Avg", "Econ", "5w"].map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{F.filter((f) => p.rec[f].bb).map((f) => { const r = p.rec[f]; return <tr key={f}><td><b>{f}</b></td><td>{overs(r.bb)}</td><td><b>{r.w}</b></td><td>{r.best[0]}/{r.best[1]}</td><td>{d2(r.br, r.w)}</td><td>{d2(r.br * 6, r.bb, 2)}</td><td>{r["5"]}</td></tr>; })}</tbody></table></div></section>}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", margin: "56px 0 18px" }}><h2 className="d h2" style={{ margin: 0 }}>Recent form</h2><div className="seg" role="group" aria-label="Batting or bowling"><button aria-pressed={mode === "bat"} onClick={() => setK("bat")}>Batting</button><button aria-pressed={mode === "bowl"} onClick={() => setK("bowl")}>Bowling</button></div></div>
      {form.length ? <ol className="scroll" style={{ display: "flex", gap: 6, alignItems: "end", paddingBottom: 6 }}>{[...form].reverse().map(([d, mid, a, b, c, f, o, has], i) => { const bar = <><b className="d" style={{ fontSize: 19 }}>{mode === "bat" ? `${a}${c ? "*" : ""}` : `${a}/${b}`}</b><i style={{ display: "block", width: "100%", height: 6 + (+a / M) * 170, background: K.night, margin: "6px 0 8px" }} /><span>{o}</span><br /><span className="mute">{f}</span><br /><span className="mute nw">{day(d)}</span></>, st = { flex: "1 0 62px", textAlign: "center" as const, fontSize: 14 }; return <li key={i} style={st}>{has ? <A to={`/match/${mid}`}>{bar}</A> : bar}</li>; })}</ol> : <p className="note">No {mode === "bat" ? "innings" : "spells"} in our records.</p>}
      {p.duels[mode].length > 0 && <section style={{ marginTop: 56, maxWidth: 820 }}><h2 className="d h2">{mode === "bat" ? "Bowlers faced most" : "Batters bowled to most"}</h2><table className="t"><thead><tr>{["", "", "Runs", "Balls", "Out", "SR"].map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead><tbody>{p.duels[mode].map(([f, q, r, n, w], i) => <tr key={i}><td><A to={`/player/${q.i}`}><b>{q.n}</b></A></td><td className="mute">{f}</td><td><b>{r}</b></td><td>{n}</td><td>{w}</td><td>{((r / n) * 100).toFixed(0)}</td></tr>)}</tbody></table></section>}
    </div>
  </>;
}
