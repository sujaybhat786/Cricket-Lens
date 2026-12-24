import { useEffect, useState, type ReactNode } from "react";
import { A } from "../router";
import { FLAGS, RATIO, kit } from "../teams";
import { Face } from "../ui";
import { isFixture, type LiveMatch } from "../live";
import { day, gender, overs, score, span, type Card, type Fixture, type Index, type Leader, type TeamRef } from "../data";

/** A flag fading into the black, always whole. Sides without one get a slab of their colours. */
const Cloth = ({ c, r }: { c: string; r?: boolean }) => FLAGS.has(c) ? <img className={`cl ${r ? "r" : ""}`} src={`/flags/${RATIO[c] ? "wide/" : ""}${c}.svg`} alt="" loading="lazy" decoding="async" /> : <i className={`cl kit ${r ? "r" : ""}`} style={{ background: `linear-gradient(${r ? 259 : 101}deg, ${kit(c).fill} 30%, ${kit(c).ink} 30% 33%, ${kit(c).fill} 33%)` }} aria-hidden="true" />;
interface Side { t: TeamRef; sc?: string; past?: string; sub?: string; hot?: boolean }
const Half = ({ s, r }: { s: Side; r?: boolean }) => <div className={`half ${r ? "r" : ""} ${s.hot ? "hot" : ""}`}><span className="nm">{s.t.n.length > 13 ? s.t.c : s.t.n}</span><b className="d">{s.past && <small>{s.past} & </small>}{s.sc ?? s.t.c}</b>{s.sub && <span className="ov">{s.sub}</span>}</div>;
/** Every match on the site is this card, a small copy of the big board: series and match on top, the two sides over their flags, then what happened or when it starts. */
function Tile({ to, series, live, meta, sides, foot, tone }: { to: string; series: string; live?: boolean; meta: string; sides: [Side, Side]; foot: ReactNode; tone?: "win" | "playing" | "soon" }) {
  return <A className={`card ${tone ?? ""}`} to={to}><div className="face2"><Cloth c={sides[0].t.c} /><Cloth c={sides[1].t.c} r /><div className="top"><b>{series}</b><span>{live && <em>Live</em>}{meta}</span></div><div className="duel"><Half s={sides[0]} /><Half s={sides[1]} r /></div></div><div className="fin">{foot}</div></A>;
}
const join = (...x: (string | false | undefined)[]) => x.filter(Boolean).join(", ");
const split = (S: string[]) => ({ sc: S.at(-1), past: S.slice(0, -1).join(" & ") || undefined });
export function MatchCard({ c }: { c: Card }) {
  const side = (t: 0 | 1): Side => { const S = c.sc.filter((x) => x[0] === t); return { t: c.teams[t], hot: c.win === t, ...split(S.map((x) => score(x[1], x[2], x[4]))), ...(S.length ? {} : { sc: "–" }), sub: S.length === 1 && c.type !== "Test" ? `${overs(S[0][3])} overs` : undefined }; };
  return <Tile to={`/match/${c.id}`} series={c.event} tone={c.win == null ? undefined : "win"} meta={join(c.no, gender(c), span(c.date, c.end))} foot={c.res} sides={[side(0), side(1)]} />;
}
export function FixtureCard({ f, now }: { f: Fixture; now: number }) {
  const p = phase(f, now), t = f.start ? Date.parse(f.start) : 0, near = t && t - now < 2 * 864e5, side = (i: 0 | 1): Side => { const [sc, ov] = (f.scores?.[i] ?? "").split(" "); return { t: f.teams[i], hot: f.winner === f.teams[i].n, sc: sc || undefined, sub: ov ? `${ov.replace(/[()]/g, "")} overs` : undefined }; };
  return <Tile to={`/preview/${f.id}`} series={f.event} tone={p === "result" ? "win" : "soon"} meta={join(f.no, f.city, day(f.start ?? f.date))} sides={[side(0), side(1)]}
    foot={p === "result" ? f.result : p === "on" ? "Being played now" : p === "over" ? "Awaiting records" : near ? <>Starts in <b className="d">{countdown(t - now)}</b></> : join(day(f.start ?? f.date), local(f))} />;
}
/** The replay of a match the live feed still lists, once we have its records. */
export const replayOf = (m: LiveMatch, ix?: Index) => ix?.matches.find((c) => c.type === m.type && c.g === m.g && m.teams.every((t) => c.teams.some((x) => x.c === t.c)) && m.start && Math.abs(Date.parse(c.date + "T12:00Z") - Date.parse(m.start)) < 20 * 36e5);
/** Goes to the preview when there is one: it shows the live score with all the matchups under it. */
export function LiveCard({ m, ix }: { m: LiveMatch; ix?: Index }) {
  const f = ix?.fixtures.find((x) => isFixture(m, x)), r = m.ended && replayOf(m, ix), cur = m.sc.at(-1), side = (t: 0 | 1): Side => { const S = m.sc.filter((x) => x.t === t); return { t: m.teams[t], hot: m.ended ? new RegExp(`^${m.teams[t].n}.* won`, "i").test(m.status) : cur?.t === t, ...split(S.map((x) => score(x.r, x.w))), sub: S.length ? `${overs(S.at(-1)!.n)} overs` : undefined }; };
  return <Tile live={!m.ended} tone={m.ended ? "win" : "playing"} to={r ? `/match/${r.id}` : f ? `/preview/${f.id}` : `/live/${m.id}`} series={f?.event || m.ev || "International"} meta={join(f?.no ?? (m.no || m.type), m.g === "f" && "Women", m.ended ? m.start ? day(m.start) : false : f?.city ?? m.venue.split(", ").at(-1))} foot={m.status} sides={[side(0), side(1)]} />;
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
