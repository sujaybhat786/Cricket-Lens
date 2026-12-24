import { useData, type Index } from "../data";
import { useTitle } from "../title";
import { BRAND } from "../brand";
type R = Record<string, { report: { trainMatches: number; testMatches: number; brier: number; accuracy: number; calibration: [number, number, number][] } }>;
const N: Record<string, string> = { odi_m: "Men's ODI", t20i_m: "Men's T20I", ipl: "IPL", odi_f: "Women's ODI", t20i_f: "Women's T20I" };
export default function About() {
  useTitle("About, sources and method");
  const w = useData<R>("wp.json").data, ix = useData<Index>("index.json").data, u = { textDecoration: "underline" };
  return <div className="wrap sec"><h1 className="d h2" style={{ fontSize: "clamp(34px, 6vw, 78px)" }}>About {BRAND}</h1>
    <div className="two"><section>
      <h2 className="d h3">Where the numbers come from</h2><p>Scores, scorecards and records are counted from ball-by-ball data published by <a style={u} href="https://cricsheet.org">Cricsheet</a>{ix && `: ${ix.archive.matches.toLocaleString("en-GB")} matches and ${(ix.archive.balls / 1e6).toFixed(1)} million deliveries. The newest match we have ended on ${ix.latest}`}. This dataset is made available under the Open Data Commons Attribution License: <a style={u} href="http://opendatacommons.org/licenses/by/1.0/">http://opendatacommons.org/licenses/by/1.0/</a>.</p>
      <p style={{ marginTop: 12 }}>Cricsheet usually publishes a match within a day or two. It withholds matches involving Afghanistan, so they are missing here. Fixtures are checked by hand.</p>
      <h2 className="d h3" style={{ marginTop: 36 }}>Win probability</h2><p>This is an estimate. For one-day and T20 games we fit how many runs a side usually still scores from the balls and wickets it has left, then how often that has been enough. It knows nothing about who is batting, the pitch or the dew.</p>
      <p style={{ marginTop: 12 }}>To test it, we trained on matches up to 2025 and scored it on 2026. A Brier score of 0.25 is a coin toss; lower is better.</p>
      {w && <table className="t" style={{ marginTop: 14 }}><thead><tr><th>Format</th><th>Trained on</th><th>Tested on</th><th>Brier</th><th>Right side</th></tr></thead><tbody>{Object.entries(w).map(([k, v]) => <tr key={k}><td><b>{N[k]}</b></td><td>{v.report.trainMatches}</td><td>{v.report.testMatches}</td><td>{v.report.brier.toFixed(3)}</td><td>{(v.report.accuracy * 100).toFixed(0)}%</td></tr>)}</tbody></table>}
      <h2 className="d h3" style={{ marginTop: 36 }}>Live scores</h2><p>These come from <a style={u} href="https://cricketdata.org">CricketData.org</a> and run a few minutes behind play. The run chart is drawn from the scores we have seen, so it is dashed where we weren't following. "Heading for" uses the same estimate as win probability. On past matches in our records, the final total fell inside that range about six times in ten.</p>
      <h2 className="d h3" style={{ marginTop: 36 }}>Privacy</h2><p>We count page visits with Cloudflare Web Analytics, so we know which pages people use and how fast they load. It sets no cookies and doesn't follow you from site to site. We run no ads and no other trackers. {BRAND} is an independent fan project. It isn't connected to any board, league or team.</p>
    </section><section>
      <h2 className="d h3">Wagon wheels and pitch maps</h2><p>These are modelled, and always say so. No open data records where a ball pitched or where it was hit. We estimate each position from the batting hand, the bowling type, the runs, the phase of the innings and how a wicket fell. The runs, wickets and players on them are real. The positions are not tracking data, so don't use them to settle an argument.</p>
      <h2 className="d h3" style={{ marginTop: 36 }}>Batting hands and bowling types</h2><p>From Wikipedia, matched by player through <a style={u} href="https://www.wikidata.org">Wikidata</a>. Where we couldn't confirm one, the player is marked and left out of filters that need it. Wikipedia text is available under <a style={u} href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
      <h2 className="d h3" style={{ marginTop: 36 }}>Flags</h2><p>From the <a style={u} href="https://github.com/lipis/flag-icons">flag-icons</a> project, under the MIT licence. The big waving ones are from <a style={u} href="https://github.com/hjnilsson/country-flags">country-flags</a>, which is in the public domain. West Indies and IPL teams have no national flag, so they fly plain team colours.</p>
    </section></div></div>;
}
