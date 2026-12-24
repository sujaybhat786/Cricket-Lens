import { useState } from "react";
import { useData, type Fixture, type Index } from "../data";
import { isFixture, useLive, type LiveMatch } from "../live";
import { Failed, Loading } from "../ui";
import { A } from "../router";
import { FixtureBoard, pulse } from "../match/Boards";
import { LiveFull } from "../match/LiveWindow";
import { FixtureCard, Head, LiveCard, phase, replayOf, useNow, Views } from "./parts";
import { useTitle } from "../title";

const teams = (m: LiveMatch) => `${m.teams[0].n} v ${m.teams[1].n}`;
const More = ({ m, f, ix }: { m: LiveMatch; f?: Fixture; ix?: Index }) => { const r = m.ended && replayOf(m, ix); return r ? <p className="lw-link"><A className="btn" to={`/match/${r.id}`}>Open it in the Match Lab</A></p> : f ? <p className="lw-link"><A className="btn q" to={`/preview/${f.id}`}>Matchups, form and the ground</A></p> : null; };

/** The live centre: the match being played, in full. With several on, pick one. */
export function LiveList() {
  useTitle("Live cricket scores");
  const L = useLive(45), ix = useData<Index>("index.json").data, now = useNow(), [pick, set] = useState(""), of = (m: LiveMatch) => ix?.fixtures.find((f) => isFixture(m, f)), on = [...L.now].sort((a, b) => Number(!!of(b)) - Number(!!of(a))), m = on.find((x) => x.id === pick) ?? on[0], f = m && of(m);
  const next = (ix?.fixtures ?? []).filter((x) => phase(x, now) === "soon").sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date)), done = (L.all ?? []).filter((x) => x.ended).sort((a, b) => (b.start ?? "").localeCompare(a.start ?? "")).slice(0, 6), quiet = !m && (L.all || !L.on || L.bad);
  return <><h1 className="sr">Live scores{m && `: ${teams(m)}, ${m.status}`}</h1><div className="wrap"><Views at="/live" /></div>
    {on.length > 1 && <div className="wrap"><div className="seg lw-pick" role="group" aria-label="Matches being played">{on.map((x) => <button key={x.id} aria-pressed={x === m} onClick={() => set(x.id)}>{pulse}{x.teams[0].c} v {x.teams[1].c}{x.g === "f" && ", Women"}</button>)}</div></div>}
    {m ? <LiveFull key={m.id} m={m} f={f} at={L.at} bad={L.bad}><More m={m} f={f} ix={ix} /></LiveFull>
      : quiet && next[0] ? <A to={`/preview/${next[0].id}`} aria-label={`Preview: ${next[0].teams[0].n} v ${next[0].teams[1].n}`}><FixtureBoard f={next[0]} /></A> : quiet ? null : <Loading what="Checking for live matches" />}
    <div className="wrap page">{quiet && <p className="note">{!L.on ? "Live scores are switched off on this copy of the site." : L.bad ? "Live scores aren't loading right now. We'll keep trying." : `Nothing is being played right now.${next[0] ? " The next match is above, and its score will appear here when it starts." : ""}`}</p>}
      {done.length > 0 && <section className="sec"><Head t="Just finished" to="/matches" more="All results" /><div className="cards">{done.map((x) => <LiveCard key={x.id} m={x} ix={ix} />)}</div></section>}
      {(m || quiet) && next.length > (m ? 0 : 1) && <section className="sec"><Head t="Next up" to="/schedule" more="Full schedule" /><div className="cards">{next.slice(m ? 0 : 1, m ? 3 : 4).map((x) => <FixtureCard key={x.id} f={x} now={now} />)}</div></section>}</div></>;
}

export function LivePage({ id }: { id: string }) {
  const L = useLive(45), ix = useData<Index>("index.json").data, m = L.all?.find((x) => x.id === id), f = m && ix?.fixtures.find((x) => isFixture(m, x));
  useTitle(m && `${teams(m)}: ${m.status}`);
  if (!m && (L.bad || L.all || !L.on)) return <Failed error={L.bad ? "x" : "404"} retry={() => location.reload()} what="live match" />;
  if (!m) return <Loading what="Getting the score" />;
  return <><h1 className="sr">{teams(m)}, {m.status}</h1><LiveFull m={m} f={f} at={L.at} bad={L.bad}><More m={m} f={f} ix={ix} /><p className="lw-link"><A to="/live">All live scores</A></p></LiveFull></>;
}
