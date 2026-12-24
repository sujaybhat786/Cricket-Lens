import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { A, go, usePath } from "./router";
import { useData, type Index } from "./data";
import { Failed, Loading } from "./ui";
import { Nav } from "./Nav";
import { Logo } from "./Logo";
import Home from "./pages/Home";
import "./theme.css";

const Matches = lazy(() => import("./pages/Matches")), MatchPage = lazy(() => import("./pages/MatchPage")), PreviewPage = lazy(() => import("./pages/PreviewPage")), PlayerPage = lazy(() => import("./pages/PlayerPage")), About = lazy(() => import("./pages/About"));
const Schedule = lazy(() => import("./pages/Browse").then((m) => ({ default: m.Schedule }))), SeriesList = lazy(() => import("./pages/Browse").then((m) => ({ default: m.SeriesList }))), Stats = lazy(() => import("./pages/Browse").then((m) => ({ default: m.Stats })));
const Players = lazy(() => import("./pages/Labs").then((m) => ({ default: m.Players }))), Teams = lazy(() => import("./pages/Labs").then((m) => ({ default: m.Teams })));
const LiveList = lazy(() => import("./pages/Live").then((m) => ({ default: m.LiveList }))), LivePage = lazy(() => import("./pages/Live").then((m) => ({ default: m.LivePage })));

/** A page that fails says so, with the menu still there, rather than leaving a blank screen. Moving to another page clears it. */
class Guard extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false };
  static getDerivedStateFromError() { return { broke: true }; }
  render() { return this.state.broke ? <Failed error="broke" retry={() => location.reload()} what="page" /> : this.props.children; }
}
/** /labs opens the newest match in the Match Lab. */
function Latest() {
  const { data, error, retry } = useData<Index>("index.json");
  useEffect(() => { if (data?.matches[0]) { history.replaceState(null, "", `/match/${data.matches[0].id}`); go(location.pathname); } }, [data]);
  return error ? <Failed error={error} retry={retry} what="page" /> : <Loading what="Opening the latest match" />;
}
export default function App() {
  const path = usePath(), [, a = "", b = "", c = ""] = path.replace(/\/$/, "").split("/");
  const page = !a ? <Home /> : a === "labs" ? <Latest /> : a === "matches" ? <Matches /> : a === "series" ? (b ? <Matches key={b} sid={b} /> : <SeriesList />) : a === "schedule" ? <Schedule /> : a === "stats" ? <Stats /> : a === "players" ? <Players /> : a === "teams" ? <Teams /> : a === "match" && b ? <MatchPage id={b} tab={c} /> : a === "preview" && b ? <PreviewPage key={b} id={b} /> : a === "player" && b ? <PlayerPage key={b} id={b} /> : a === "live" ? (b ? <LivePage id={b} /> : <LiveList />) : a === "about" ? <About /> : <Failed error="404" retry={() => {}} what="page" />;
  return (
    <div className="site">
      <Nav />
      <main><Guard key={`${a}/${b}`}><Suspense fallback={<Loading />}>{page}</Suspense></Guard></main>
      <footer className="foot"><div className="wrap"><Logo /><p>Ball-by-ball data from <a href="https://cricsheet.org">Cricsheet</a>. This dataset is made available under the Open Data Commons Attribution License: <a href="http://opendatacommons.org/licenses/by/1.0/">http://opendatacommons.org/licenses/by/1.0/</a>. Win probability is our estimate, and wagon wheels and pitch maps are modelled. <A to="/about">How it works</A>. An independent fan project, not connected to any board, league or team.</p></div></footer>
    </div>
  );
}
