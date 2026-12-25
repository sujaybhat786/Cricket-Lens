import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useData, type Index } from "../data";
import { Failed, Guard, Loading } from "../ui";
import { A } from "../router";
import { BRAND } from "../brand";
import { isFixture, useLive } from "../live";
import { fixtures, recent } from "../results";
import { DoneBoard, FixtureCard, Head, Leaders, LiveCard, Rail, useNow } from "./parts";
import { Sex, soonest } from "./Browse";

const stars = () => import("../Stars"), Stars = lazy(stars);
/** Holds the space for something heavy and loads it a little before it is scrolled to. */
function Soon({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), [near, set] = useState(false);
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { set(true); o.disconnect(); } }, { rootMargin: "500px 0px" }); o.observe(ref.current!); const t = setTimeout(() => void stars().catch(() => {}), 1500); return () => { o.disconnect(); clearTimeout(t); }; }, []);
  return <div ref={ref} className="stars-slot">{near && <Suspense fallback={<Loading what="Loading the Player Lab" />}>{children}</Suspense>}</div>;
}

export default function Home() {
  const { data: ix, error, retry } = useData<Index>("index.json"), now = useNow(), [g, setG] = useState<"m" | "f">("m"), L = useLive(45), all = L.all;
  const F = useMemo(() => (ix ? fixtures(ix, all) : []), [ix, all]), done = useMemo(() => (ix ? recent(ix, all).filter((d) => d.type !== "IPL").slice(0, 14).map((d) => <DoneBoard key={d.id} d={d} />) : []), [ix, all]);
  if (error) return <Failed error={error} retry={retry} what="page" />;
  if (!ix) return <Loading what="Loading the scoreboard" />;
  const of = (x: (typeof L.now)[0]) => ix.fixtures.find((f) => isFixture(x, f)), on = [...L.now].sort((a, b) => Number(!!of(b)) - Number(!!of(a))), next = soonest(F, now).filter((f) => !on.some((x) => isFixture(x, f)));
  return <>
    <h1 className="sr">{BRAND}: every ball of international cricket, taken apart</h1>
    <div className="wrap first"><Head t={on.length ? "Live and upcoming" : "Upcoming matches"} to="/schedule" more="Full schedule" /></div>
    <Rail label="Upcoming matches">{on.map((x) => <LiveCard key={of(x)?.id ?? x.id} m={x} ix={ix} />)}{next.map((f) => <FixtureCard key={f.id} f={f} now={now} />)}</Rail>
    <div className="wrap"><Head t="Recent results" to="/matches" more="All results" /></div>
    <Rail label="Recent results" big>{done}</Rail>
    <Guard small={<div className="wrap sec"><Head t="Player Lab" to="/players" more="Any player" /><p className="note">The player showcase didn't load. <A to="/players" style={{ textDecoration: "underline" }}>Open the Player Lab</A> instead, or refresh the page.</p></div>}><Soon><Stars /></Soon></Guard>
    <section className="sec wrap"><Head t="Top players" to="/stats" more="All stats"><Sex g={g} set={setG} /></Head><div className="lead"><Leaders t="Most runs" L={ix.leaders[g].runs} n={3} /><Leaders t="Most wickets" L={ix.leaders[g].wkts} n={3} /><Leaders t="Most sixes" L={ix.leaders[g].sixes} n={3} /></div></section>
  </>;
}
