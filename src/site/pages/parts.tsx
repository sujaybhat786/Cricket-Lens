import { useEffect, useState, type ReactNode } from "react";
import { A } from "../router";
import { Mini } from "../match/Flag";
import { Face } from "../ui";
import { isFixture, type LiveMatch } from "../live";
import { day, gender, overs, score, span, type Card, type Fixture, type Leader, type TeamRef } from "../data";

const Row = ({ t, sc, sub, lost }: { t: TeamRef; sc?: string; sub?: string; lost?: boolean }) => <div className={`row ${lost ? "lost" : ""}`}><Mini c={t.c} /><b className="nm">{t.n}</b>{sc && <span className="pts"><b className="d">{sc}</b>{sub && <small>{sub}</small>}</span>}</div>;
/** Every match on the site is this card: series on top, which match and where, the two sides, then what happened or when it starts. */
function Tile({ to, series, tag, live, meta, rows, foot, tone }: { to: string; series: string; tag: string; live?: boolean; meta: string; rows: ReactNode; foot: ReactNode; tone?: "win" | "playing" | "soon" }) {
  return <A className={`card ${tone ?? ""}`} to={to}><div className="top"><b>{series}</b>{live ? <em className="tag on"><i>Live</i></em> : <em className="tag"><i>{tag}</i></em>}</div><p className="meta">{meta}</p><div className="rows">{rows}</div><div className="fin">{foot}</div></A>;
}
const join = (...x: (string | false | undefined)[]) => x.filter(Boolean).join(", ");
export function MatchCard({ c }: { c: Card }) {
  return <Tile to={`/match/${c.id}`} series={c.event} tag={c.type} tone={c.win == null ? undefined : "win"} meta={join(c.no === c.type ? gender(c) : join(c.no, gender(c)), c.city || c.venue, span(c.date, c.end))} foot={c.res}
    rows={([0, 1] as const).map((t) => { const S = c.sc.filter((x) => x[0] === t); return <Row key={t} t={c.teams[t]} lost={c.win === 1 - t} sc={S.map((x) => score(x[1], x[2], x[4])).join(" & ") || "–"} sub={S.length === 1 && c.type !== "Test" ? overs(S[0][3]) : undefined} />; })} />;
}
export function FixtureCard({ f, now }: { f: Fixture; now: number }) {
  const p = phase(f, now), t = f.start ? Date.parse(f.start) : 0, near = t && t - now < 2 * 864e5;
  return <Tile to={`/preview/${f.id}`} series={f.event} tag={f.type} tone={p === "result" ? "win" : "soon"} meta={join(f.no, f.city, day(f.start ?? f.date))} rows={([0, 1] as const).map((i) => { const [sc, ov] = (f.scores?.[i] ?? "").split(" "); return <Row key={i} t={f.teams[i]} lost={!!f.winner && f.winner !== f.teams[i].n} sc={sc || undefined} sub={ov?.replace(/[()]/g, "")} />; })}
    foot={p === "result" ? f.result : p === "on" ? "Being played now" : p === "over" ? "Awaiting records" : near ? <>Starts in <b className="d">{countdown(t - now)}</b></> : join(day(f.start ?? f.date), local(f))} />;
}
/** Goes to the preview when there is one: it shows the live score with all the matchups under it. */
export function LiveCard({ m, fx }: { m: LiveMatch; fx?: Fixture[] }) {
  const f = fx?.find((x) => isFixture(m, x));
  return <Tile live tone="playing" to={f ? `/preview/${f.id}` : `/live/${m.id}`} series={f?.event || m.ev || "International"} tag={m.type} meta={join(f?.no ?? (m.no || m.type), m.g === "f" && "Women", f?.city ?? m.venue.split(", ").at(-1))} foot={m.status}
    rows={([0, 1] as const).map((t) => { const S = m.sc.filter((x) => x.t === t); return <Row key={t} t={m.teams[t]} sc={S.map((x) => score(x.r, x.w)).join(" & ") || undefined} sub={S.length ? overs(S.at(-1)!.n) : undefined} />; })} />;
}
/** Live, coming up and finished are three views of one thing. */
export const Views = ({ at }: { at: string }) => <nav className="seg views" aria-label="Matches">{[["/live", "Live"], ["/schedule", "Coming up"], ["/matches", "Results"], ["/series", "Series"]].map(([to, l]) => <A key={to} to={to} aria-current={at === to ? "page" : undefined}>{l}</A>)}</nav>;
export const Head = ({ t, to, more, children }: { t: string; to?: string; more?: string; children?: ReactNode }) => <div className="head"><h2 className="d h2">{t}</h2>{children}{to && <A to={to}>{more}</A>}</div>;

const LEN: Record<string, number> = { T20: 4, T20I: 4, IPL: 4, ODI: 9, Test: 24 * 4 + 9 };
export function useNow(ms = 1000) { const [n, set] = useState(Date.now); useEffect(() => { const i = setInterval(() => set(Date.now()), ms); return () => clearInterval(i); }, [ms]); return n; }
export function phase(f: Fixture, now: number): "result" | "soon" | "on" | "over" { if (f.result) return "result"; const t = f.start ? Date.parse(f.start) : Date.parse(f.date + "T00:00Z") + 432e5; return now < t ? "soon" : now < t + LEN[f.type] * 36e5 ? "on" : "over"; }
export function countdown(ms: number) { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, p = (x: number) => String(x).padStart(2, "0"); return d ? `${d}d ${p(h)}h ${p(m)}m` : `${p(h)}:${p(m)}:${p(s % 60)}`; }
export const local = (f: Fixture) => (f.start ? new Date(f.start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "Time to be confirmed");

export function Leaders({ t, L, n = 9 }: { t: string; L: Leader[]; n?: number }) {
  if (!L.length) return null; const r = L.slice(0, n);
  return <div className="panelet"><h3>{t}</h3>{r.map((x, i) => <A key={x.i} to={`/player/${x.i}`} className="ld"><small>{i + 1}</small><Face p={x} /><div><b>{x.n}</b><span>{x.team}, {x.sub}</span></div><b className="d">{x.v}</b></A>)}</div>;
}
