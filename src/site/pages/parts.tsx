import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { A } from "../router";
import { FLAGS, RATIO, kit } from "../teams";
import { Face } from "../ui";
import { isFixture, type LiveMatch } from "../live";
import { plain, type Done } from "../results";
import { Board } from "../match/Hero";
import { day, overs, score, type Fixture, type Index, type Leader, type TeamRef } from "../data";

/** A flag fading into the black, always whole. Sides without one get a slab of their colours. */
const Cloth = ({ c, r }: { c: string; r?: boolean }) => FLAGS.has(c) ? <img className={`cl ${r ? "r" : ""}`} src={`/flags/${RATIO[c] ? "wide/" : ""}${c}.svg`} alt="" loading="lazy" decoding="async" /> : <i className={`cl kit ${r ? "r" : ""}`} style={{ background: `linear-gradient(${r ? 259 : 101}deg, ${kit(c).fill} 30%, ${kit(c).ink} 30% 33%, ${kit(c).fill} 33%)` }} aria-hidden="true" />;
interface Side { t: TeamRef; sc?: string; past?: string; sub?: string; hot?: boolean }
const Half = ({ s, r }: { s: Side; r?: boolean }) => <div className={`half ${r ? "r" : ""} ${s.hot ? "hot" : ""}`}><span className="nm">{s.t.n.length > 13 ? s.t.c : s.t.n}</span><b className="d">{s.past && <small>{s.past} & </small>}{s.sc ?? s.t.c}</b>{s.sub && <span className="ov">{s.sub}</span>}</div>;
/** A tour's name, linked to its page wherever it is written. */
export const Tour = ({ n, sid }: { n: string; sid?: string }) => (sid ? <A className="tour" to={`/series/${sid}`}>{n}</A> : <>{n}</>);
/** Every match on the site is this card, a small copy of the big board: series and match on top, the two sides over their flags, then what happened or when it starts.
 *  The whole card opens the match; the series name opens the series. */
function Tile({ to, series, sid, live, meta, sides, foot, tone, say }: { to: string; series: string; sid?: string; live?: boolean; meta: string; sides: [Side, Side]; foot: ReactNode; tone?: "win" | "playing" | "soon"; say: string }) {
  return <article className={`card ${tone ?? ""}`}><A className="cover" to={to} aria-label={`${sides[0].t.n} v ${sides[1].t.n}, ${meta}. ${say}`} /><div className="face2"><Cloth c={sides[0].t.c} /><Cloth c={sides[1].t.c} r /><div className="top"><b><Tour n={series} sid={sid} /></b><span>{live && <em>Live</em>}{meta}</span></div><div className="duel"><Half s={sides[0]} /><Half s={sides[1]} r /></div></div><div className="fin">{foot}</div></article>;
}
const join = (...x: (string | false | undefined)[]) => x.filter(Boolean).join(", ");
const split = (S: string[]) => ({ sc: S.at(-1), past: S.slice(0, -1).join(" & ") || undefined });
/** A finished match, whether we hold every ball or only the score so far. */
export function DoneCard({ d }: { d: Done }) {
  const side = (t: 0 | 1): Side => { const s = d.sides[t]; return { t: d.teams[t], hot: d.win === t, sc: s.sc ?? "–", past: s.past, sub: s.ov ? `${s.ov} overs` : undefined }; };
  return <Tile to={d.to} series={d.event} sid={d.sid} tone={d.win == null ? undefined : "win"} meta={join(d.no, d.when)} foot={d.res} say={d.res} sides={[side(0), side(1)]} />;
}
/** One finished match on the big board: whole flags in the wind, but only while it is near the screen. */
export function DoneBoard({ d }: { d: Done }) {
  const ref = useRef<HTMLElement>(null), [near, set] = useState(false);
  useEffect(() => { const o = new IntersectionObserver((e) => set(e.at(-1)!.isIntersecting), { rootMargin: "200px 500px" }); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return <article className="bigone" ref={ref}><A className="cover" to={d.to} aria-label={`${d.teams[0].n} v ${d.teams[1].n}, ${d.no}. ${d.res}`} /><DoneFace d={d} still={!near} foot={<span className="open">{d.full ? "Open the Match Lab" : "See the match report"}</span>} /></article>;
}
export function DoneFace({ d, still, foot }: { d: Done; still?: boolean; foot?: ReactNode }) {
  const side = (t: 0 | 1) => { const s = d.sides[t], [r, w] = (s.sc ?? "–").split("/"); return <div className={d.win === t ? "on" : ""}><span className="code d">{d.teams[t].c}</span>{(d.type === "Test" || s.past) && <span className="past d">{s.past && `${s.past} &`}</span>}<span className="big d">{r}<small>{w && `/${w}`}</small></span><span className="ovs">{s.ov ? `${s.ov} overs` : ""}</span></div>; };
  return <Board still={still} codes={[d.teams[0].c, d.teams[1].c]} top={[<><b><Tour n={d.event} sid={d.sid} /></b><small>{d.no}</small></>, <><b className="hide-s">{d.venue}</b><small>{join(d.city !== d.venue && d.city, d.when)}</small></>]} left={side(0)} right={side(1)}
    foot={<div className="board-foot"><div className="wrap"><p className="res d">{d.res}</p><p className="mute">{d.pom && <>Player of the match: {d.pom}</>}{foot}</p></div></div>} />;
}
/** A match still to come. */
export function FixtureCard({ f, now }: { f: Fixture; now: number }) {
  const p = phase(f, now), t = f.start ? Date.parse(f.start) : 0, near = t && t - now < 2 * 864e5;
  return <Tile to={`/preview/${f.id}`} series={f.event} sid={f.sid} tone="soon" meta={join(f.no, f.city, day(f.start ?? f.date))} say={`${day(f.start ?? f.date)}, ${local(f)}`} sides={[{ t: f.teams[0] }, { t: f.teams[1] }]}
    foot={p === "on" ? "Being played now" : p === "over" ? "Result to come" : near ? <>Starts in <b className="d">{countdown(t - now)}</b></> : join(day(f.start ?? f.date), local(f))} />;
}
/** The replay of a match the live feed still lists, once we have its records. */
export const replayOf = (m: LiveMatch, ix?: Index) => ix?.matches.find((c) => c.type === m.type && c.g === m.g && m.teams.every((t) => c.teams.some((x) => x.c === t.c)) && m.start && Math.abs(Date.parse(c.date + "T12:00Z") - Date.parse(m.start)) < 20 * 36e5);
/** Goes to the preview when there is one: it shows the live score with all the matchups under it. */
export function LiveCard({ m, ix }: { m: LiveMatch; ix?: Index }) {
  const f = ix?.fixtures.find((x) => isFixture(m, x)), r = m.ended && replayOf(m, ix), cur = m.sc.at(-1), side = (t: 0 | 1): Side => { const S = m.sc.filter((x) => x.t === t); return { t: m.teams[t], hot: m.ended ? new RegExp(`^${m.teams[t].n}.* won`, "i").test(m.status) : cur?.t === t, ...split(S.map((x) => score(x.r, x.w))), sub: S.length ? `${overs(S.at(-1)!.n)} overs` : undefined }; };
  return <Tile live={!m.ended} tone={m.ended ? "win" : "playing"} to={r ? `/match/${r.id}` : f ? `/preview/${f.id}` : `/live/${m.id}`} series={f?.event || m.ev || "International"} sid={f?.sid} say={plain(m.status)} meta={join(f?.no ?? (m.no || m.type), m.g === "f" && "Women", m.ended ? m.start ? day(m.start) : false : f?.city ?? m.venue.split(", ").at(-1))} foot={plain(m.status)} sides={[side(0), side(1)]} />;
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

/** A strip of cards. It swipes on a phone; a mouse gets arrows, shown only when there is more that way. `big` holds full scoreboards, one at a time. */
export function Rail({ label, big, children }: { label: string; big?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [at, set] = useState<[boolean, boolean]>([false, false]), look = useCallback(() => { const e = box.current; if (e) set([e.scrollLeft > 8, e.scrollLeft + e.clientWidth < e.scrollWidth - 8]); }, []);
  const moved = useRef(false);
  // a live card can join the front of the row after it is drawn: stay at the start unless somebody has moved it
  useEffect(() => { if (!moved.current) box.current!.scrollLeft = 0; look(); const o = new ResizeObserver(look); o.observe(box.current!); return () => o.disconnect(); }, [look, children]);
  const touch = () => { moved.current = true; }, by = (n: number) => { touch(); const e = box.current!, c = e.firstElementChild as HTMLElement | null, w = (c?.offsetWidth ?? 330) + 14; e.scrollBy({ left: n * (big ? w : Math.max(w, Math.floor(e.clientWidth / w) * w * .75)), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, arrow = <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>;
  return <section className={`wrap rail ${big ? "bigs" : ""}`} aria-label={label}><button className="b" hidden={!at[0]} onClick={() => by(-1)} aria-label={`${label}: back`}>{arrow}</button><div ref={box} onScroll={look} onPointerDown={touch} onWheel={touch} onKeyDown={touch} tabIndex={-1}>{children}</div><button hidden={!at[1]} onClick={() => by(1)} aria-label={`${label}: more`}>{arrow}</button></section>;
}
