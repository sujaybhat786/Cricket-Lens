import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { decode, useData, type Index, type Match, type MatchDoc } from "../data";
import { Failed, Loading } from "../ui";
import { A } from "../router";
import { stateAt, useReplay } from "../match/replay";
import { MatchHero } from "../match/Hero";
import { Strip } from "../match/Strip";
import { BRAND } from "../brand";
import { isFixture, useLive, type LiveMatch } from "../live";
import { LiveBoard } from "../match/Boards";
import { FixtureCard, Head, Leaders, LiveCard, MatchCard, phase, useNow } from "./parts";
import { Sex, soonest } from "./Browse";

/** The latest match on the big board, ready to play back. */
function Feature({ m }: { m: Match }) {
  const r = useReplay(m), s = useMemo(() => stateAt(m, r.pos), [m, r.pos]);
  return <div className="feature">
    <A to={`/match/${m.id}`} aria-label={`${m.teams[0].n} v ${m.teams[1].n}, ${m.res}. Open the match`}><MatchHero m={m} s={s} r={r} /></A>
    <div className="deck wrap"><Strip m={m} r={r} /><div className="acts"><button className="btn" onClick={r.toggle}>{r.playing ? "Pause" : r.pos >= r.N || r.intro ? "Watch it back in a minute" : "Play on"}</button><A className="btn q" to={`/match/${m.id}`}>Open the Match Lab</A></div></div>
  </div>;
}

/** A strip of cards. It swipes on a phone; a mouse gets arrows, shown only when there is more that way. */
function Rail({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [at, set] = useState<[boolean, boolean]>([false, true]), look = useCallback(() => { const e = box.current; if (e) set([e.scrollLeft > 8, e.scrollLeft + e.clientWidth < e.scrollWidth - 8]); }, []);
  useEffect(() => { look(); addEventListener("resize", look); return () => removeEventListener("resize", look); }, [look]);
  const by = (d: number) => box.current?.scrollBy({ left: d * box.current.clientWidth * .7, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), arrow = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>;
  return <section className="wrap rail" aria-label="Live, next and latest matches"><button className="b" hidden={!at[0]} onClick={() => by(-1)} aria-label="Earlier cards">{arrow}</button><div ref={box} onScroll={look}>{children}</div><button hidden={!at[1]} onClick={() => by(1)} aria-label="More cards">{arrow}</button></section>;
}

export default function Home() {
  const { data: ix, error, retry } = useData<Index>("index.json"), now = useNow(), [g, setG] = useState<"m" | "f">("m"), L = useLive(45);
  // The newest match of the series that plays next, or simply the newest match.
  const star = useMemo(() => { if (!ix) return null; for (const f of soonest(ix.fixtures, Date.now())) { const c = ix.matches.find((x) => x.sid === f.sid); if (c) return c.id; } return ix.matches[0]?.id ?? null; }, [ix]);
  const doc = useData<MatchDoc>(star ? `m/${star}.json` : null), m = useMemo(() => (doc.data ? decode(doc.data) : null), [doc.data]);
  if (error) return <Failed error={error} retry={retry} what="page" />;
  if (!ix) return <Loading what="Loading the scoreboard" />;
  const next = soonest(ix.fixtures, now).filter((f) => !(L.wait && phase(f, now) === "on") && !L.now.some((x) => isFixture(x, f))), of = (x: LiveMatch) => ix.fixtures.find((f) => isFixture(x, f)), on = [...L.now].sort((a, b) => Number(!!of(b)) - Number(!!of(a))), top = on[0], unsure = L.wait && ix.fixtures.some((f) => phase(f, now) === "on"), done = ix.matches.filter((c) => c.type !== "IPL"), fresh = ix.fixtures.filter((f) => f.result);
  return <>
    <h1 className="sr">{BRAND}: every ball of international cricket, taken apart</h1>
    {top ? <A className="feature" to={of(top) ? `/preview/${of(top)!.id}` : `/live/${top.id}`} aria-label={`Live: ${top.teams[0].n} v ${top.teams[1].n}, ${top.status}. Open the live score`}><LiveBoard m={top} f={of(top)} /><span className="wrap go"><span className="btn">Follow it live</span></span></A> : m && !unsure ? <Feature key={m.id} m={m} /> : doc.error ? <Failed error={doc.error} retry={doc.retry} what="match" /> : <div className={`hold ${unsure ? "on" : ""}`}><Loading what="Loading the match" /></div>}
    <Rail>{on.slice(1).map((x) => <LiveCard key={x.id} m={x} ix={ix} />)}{next.slice(0, 2).map((f) => <FixtureCard key={f.id} f={f} now={now} />)}{fresh.map((f) => <FixtureCard key={f.id} f={f} now={now} />)}{done.slice(0, 4).map((c) => <MatchCard key={c.id} c={c} />)}</Rail>
    {next.length > 2 && <section className="sec wrap"><Head t="Coming up" to="/schedule" more="Full schedule" /><div className="cards">{next.slice(2, 5).map((f) => <FixtureCard key={f.id} f={f} now={now} />)}</div></section>}
    <section className="sec wrap"><Head t="Results" to="/matches" more="All results" /><div className="cards few">{done.slice(4, 10).map((c) => <MatchCard key={c.id} c={c} />)}</div></section>
    <section className="sec wrap"><Head t="Top players" to="/stats" more="All stats"><Sex g={g} set={setG} /></Head><div className="lead"><Leaders t="Most runs" L={ix.leaders[g].runs} n={3} /><Leaders t="Most wickets" L={ix.leaders[g].wkts} n={3} /><Leaders t="Most sixes" L={ix.leaders[g].sixes} n={3} /></div></section>
  </>;
}
