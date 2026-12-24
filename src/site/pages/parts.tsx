import { useEffect, useState } from "react";
import { A } from "../router";
import { TEAM } from "../../viz/common";
import { Mini } from "../match/Flag";
import { Face } from "../ui";
import { isFixture, type LiveMatch } from "../live";
import { day, gender, overs, score, span, type Card, type Fixture, type Leader } from "../data";

export function MatchCard({ c }: { c: Card }) {
  const N = c.sc.reduce((s, x) => s + x[3], 0) || 1;
  return (
    <A className="card" to={`/match/${c.id}`}>
      <div className="top"><span>{c.type === "Test" ? c.no : `${c.no}`}{gender(c) && `, ${gender(c)}`}</span><span className="nw">{span(c.date, c.end)}</span></div>
      <div className="rows">{[0, 1].map((t) => <div key={t} className={`row ${c.win === 1 - t ? "lost" : ""}`}><Mini c={c.teams[t].c} /><span className="d">{c.teams[t].c}</span><span className="sc d">{c.sc.filter((x) => x[0] === t).map((x) => score(x[1], x[2], x[4])).join(" & ") || "–"}</span></div>)}</div>
      <p className="fin">{c.res}</p>
      <svg className="tug" viewBox="0 0 240 34" preserveAspectRatio="none" aria-hidden="true">
        {c.sp ? (() => { const L = c.sp.map((p, i) => `${((i / (c.sp!.length - 1)) * 240).toFixed(1)} ${(33 - p * .32).toFixed(1)}`).join("L"); return <><path d={`M0 17L${L}L240 17Z`} fill={TEAM[0]} opacity=".14" /><path d="M0 17H240" stroke="#2a3a32" strokeDasharray="3 4" /><path d={`M${L}`} fill="none" stroke={TEAM[0]} strokeWidth="2" vectorEffect="non-scaling-stroke" /></>; })()
          : c.sc.reduce<{ x: number; e: React.ReactNode[] }>((a, x, i) => { const w = (x[3] / N) * 240; a.e.push(<rect key={i} x={a.x} y="26" width={Math.max(.5, w - 1.5)} height="8" fill={TEAM[x[0]]} />); return { x: a.x + w, e: a.e }; }, { x: 0, e: [] }).e}
      </svg>
    </A>
  );
}

const LEN: Record<string, number> = { T20: 4, T20I: 4, IPL: 4, ODI: 9, Test: 24 * 4 + 9 };
export function useNow(ms = 1000) { const [n, set] = useState(Date.now); useEffect(() => { const i = setInterval(() => set(Date.now()), ms); return () => clearInterval(i); }, [ms]); return n; }
export function phase(f: Fixture, now: number): "result" | "soon" | "on" | "over" { if (f.result) return "result"; const t = f.start ? Date.parse(f.start) : Date.parse(f.date + "T00:00Z") + 432e5; return now < t ? "soon" : now < t + LEN[f.type] * 36e5 ? "on" : "over"; }
export function countdown(ms: number) { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, p = (x: number) => String(x).padStart(2, "0"); return d ? `${d}d ${p(h)}h ${p(m)}m` : `${p(h)}:${p(m)}:${p(s % 60)}`; }
export const local = (f: Fixture) => (f.start ? new Date(f.start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "Time to be confirmed");

export function FixtureRow({ f, now }: { f: Fixture; now: number }) {
  const p = phase(f, now);
  return (
    <li><A className="fx" to={`/preview/${f.id}`}>
      <span><b style={{ display: "block" }}>{day(f.start ?? f.date)}</b><span className="mute" style={{ fontSize: 14.5 }}>{p === "result" ? "Result" : local(f)}</span></span>
      <span className="vs d"><Mini c={f.teams[0].c} />{f.teams[0].n} v <Mini c={f.teams[1].c} />{f.teams[1].n}</span>
      <span className="mute">{f.no}, {f.city}</span>
      <span className="r"><b>{p === "result" ? f.result : p === "soon" ? (f.start && Date.parse(f.start) - now < 2 * 864e5 ? countdown(Date.parse(f.start) - now) : "Preview") : p === "on" ? "Being played now" : "Awaiting records"}</b></span>
    </A></li>
  );
}
export function Leaders({ t, L }: { t: string; L: Leader[] }) {
  if (!L.length) return null; const [a, ...r] = L;
  return <div><h3 className="d h3">{t}</h3>
    <A to={`/player/${a.i}`} className="ld one"><Face p={a} big /><div><div className="d">{a.v}</div><b>{a.n}</b><br /><span className="mute">{a.team}, {a.sub}</span></div></A>
    {r.map((x) => <A key={x.i} to={`/player/${x.i}`} className="ld"><Face p={x} /><div><b>{x.n}</b><br /><span className="mute">{x.team}, {x.sub}</span></div><div className="d">{x.v}</div></A>)}</div>;
}
/** Goes to the preview when there is one: it shows the live score with all the matchups under it. */
export const LiveRow = ({ m, fx }: { m: LiveMatch; fx?: Fixture[] }) => <li><A className="fx" to={fx?.some((f) => isFixture(m, f)) ? `/preview/${fx.find((f) => isFixture(m, f))!.id}` : `/live/${m.id}`}><span><b style={{ color: "var(--wkt)" }}>Live</b><br /><span className="mute" style={{ fontSize: 14.5 }}>{[m.type, m.g === "f" && "Women"].filter(Boolean).join(", ")}</span></span><span className="vs d"><Mini c={m.teams[0].c} />{m.teams[0].n} v <Mini c={m.teams[1].c} />{m.teams[1].n}</span><span className="mute">{m.status}</span><span className="r">{m.sc.map((s, i) => <b key={i} style={{ display: "block" }}>{m.teams[s.t].c} {score(s.r, s.w)} <span className="mute">({overs(s.n)})</span></b>)}</span></A></li>;
