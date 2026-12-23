import { lazy, Suspense, useEffect, useState } from "react";
import { A, usePath } from "./router";
import { Failed, Loading } from "./ui";
import { LIVE } from "./live";
import Home from "./pages/Home";
import "./theme.css";

const Matches = lazy(() => import("./pages/Matches")), MatchPage = lazy(() => import("./pages/MatchPage")), PreviewPage = lazy(() => import("./pages/PreviewPage")), PlayerPage = lazy(() => import("./pages/PlayerPage")), About = lazy(() => import("./pages/About")), Labs = lazy(() => import("../labs/LabsApp"));
const LiveList = lazy(() => import("./pages/Live").then((m) => ({ default: m.LiveList }))), LivePage = lazy(() => import("./pages/Live").then((m) => ({ default: m.LivePage })));

export type SetLight = (l: "day" | "night") => void;
export function useLight(set: SetLight, l: "day" | "night" | null) { useEffect(() => { if (l) set(l); }, [l, set]); }
const HOME = "CricLens: watch any match back, ball by ball";
export function useTitle(t?: string | null | false) { useEffect(() => { if (t) document.title = `${t} | CricLens`; return () => { document.title = HOME; }; }, [t]); }

export default function App() {
  const path = usePath(), [light, setLight] = useState<"day" | "night">("night"), [, a = "", b = "", c = ""] = path.replace(/\/$/, "").split("/");
  useEffect(() => { document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light === "day" ? "#e6eff6" : "#0f1335"); }, [light]);
  if (a === "labs") return <Suspense fallback={<div className="site"><Loading what="Opening the Labs" /></div>}><Labs /></Suspense>;
  const P = { setLight }, page = !a ? <Home {...P} /> : a === "matches" ? <Matches {...P} /> : a === "series" && b ? <Matches key={b} {...P} sid={b} /> : a === "match" && b ? <MatchPage {...P} id={b} tab={c} /> : a === "preview" && b ? <PreviewPage key={b} {...P} id={b} /> : a === "player" && b ? <PlayerPage key={b} {...P} id={b} /> : a === "live" ? (b ? <LivePage {...P} id={b} /> : <LiveList {...P} />) : a === "about" ? <About {...P} /> : <Failed error="404" retry={() => {}} what="page" />;
  const cur = (x: string) => (a === x || (x === "matches" && ["match", "series", "preview"].includes(a)) ? "page" : undefined);
  return (
    <div className="site" data-light={light}>
      <header className="bar"><div className="wrap"><A to="/" className="mark d" aria-label="CricLens home">CricLens</A><nav aria-label="Main">{LIVE && <A to="/live" aria-current={cur("live")}>Live</A>}<A to="/matches" aria-current={cur("matches")}>Matches</A><A to="/labs" >IPL Labs</A><A to="/about" aria-current={cur("about")}>About</A></nav></div></header>
      <main><Suspense fallback={<Loading />}>{page}</Suspense></main>
      <footer className="foot"><div className="wrap"><b style={{ color: "var(--ink)" }}>CricLens</b><p>Ball-by-ball data from <a href="https://cricsheet.org">Cricsheet</a>, made available under the <a href="http://opendatacommons.org/licenses/by/1.0/">Open Data Commons Attribution License</a>. Player photos from Wikimedia Commons, <A to="/about">credited here</A>. Win probability is our own estimate. An independent fan project, not connected to any board, league or team.</p></div></footer>
    </div>
  );
}
