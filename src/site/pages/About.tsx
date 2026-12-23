import { useData, type Index } from "../data";
import { useLight, useTitle, type SetLight } from "../App";
type R = Record<string, { report: { trainMatches: number; testMatches: number; brier: number; accuracy: number; calibration: [number, number, number][] } }>;
const N: Record<string, string> = { odi_m: "Men's ODI", t20i_m: "Men's T20I", ipl: "IPL", odi_f: "Women's ODI", t20i_f: "Women's T20I" };
export default function About({ setLight }: { setLight: SetLight }) {
  useLight(setLight, "day"); useTitle("About, sources and photo credits");
  const w = useData<R>("wp.json").data, c = useData<{ n: string; by: string; lic: string; url: string; licUrl: string }[]>("credits.json").data, ix = useData<Index>("index.json").data, u = { textDecoration: "underline" };
  return <div className="wrap sec"><h1 className="d h2" style={{ fontSize: "clamp(34px, 6vw, 78px)" }}>About CricLens</h1>
    <div className="two"><section>
      <h2 className="d h3">Where the numbers come from</h2><p>Scores, scorecards and records are counted from ball-by-ball data published by <a style={u} href="https://cricsheet.org">Cricsheet</a>{ix && `: ${ix.archive.matches.toLocaleString("en-GB")} matches and ${(ix.archive.balls / 1e6).toFixed(1)} million deliveries. The newest match we have ended on ${ix.latest}`}. This dataset is made available under the Open Data Commons Attribution License: <a style={u} href="http://opendatacommons.org/licenses/by/1.0/">http://opendatacommons.org/licenses/by/1.0/</a>.</p>
      <p style={{ marginTop: 12 }}>Cricsheet usually publishes a match within a day or two. It withholds matches involving Afghanistan, so they are missing here. Fixtures are checked by hand.</p>
      <h2 className="d h3" style={{ marginTop: 36 }}>Win probability</h2><p>This is an estimate, and the only modelled number on match pages. For one-day and T20 games we fit how many runs a side usually still scores from the balls and wickets it has left, then how often that has been enough. It knows nothing about who is batting, the pitch or the dew.</p>
      <p style={{ marginTop: 12 }}>To test it, we trained on matches up to 2025 and scored it on 2026. A Brier score of 0.25 is a coin toss; lower is better.</p>
      {w && <table className="t" style={{ marginTop: 14 }}><thead><tr><th>Format</th><th>Trained on</th><th>Tested on</th><th>Brier</th><th>Right side</th></tr></thead><tbody>{Object.entries(w).map(([k, v]) => <tr key={k}><td><b>{N[k]}</b></td><td>{v.report.trainMatches}</td><td>{v.report.testMatches}</td><td>{v.report.brier.toFixed(3)}</td><td>{(v.report.accuracy * 100).toFixed(0)}%</td></tr>)}</tbody></table>}
      <h2 className="d h3" style={{ marginTop: 36 }}>The Labs</h2><p>The IPL Labs include wagon wheels and pitch maps. Open data has no ball tracking, so those positions are statistical reconstructions and are labelled as modelled. The runs and wickets on them are real.</p>
      <h2 className="d h3" style={{ marginTop: 36 }}>Privacy</h2><p>We set no cookies and run no tracking. CricLens is an independent fan project. It isn't connected to any board, league or team.</p>
    </section><section><h2 className="d h3">Photo credits</h2><p className="mute" style={{ marginBottom: 12 }}>All from Wikimedia Commons, cropped and resized. Players without a freely licensed photo show their initials.</p>
      {c && <ul style={{ fontSize: 14.5, columns: "260px 2", columnGap: 28 }}>{c.map((x) => <li key={x.url + x.n} style={{ padding: "4px 0", breakInside: "avoid" }}><a style={u} href={x.url} rel="noreferrer">{x.n}</a> <span className="mute">{x.by}, {x.licUrl ? <a style={u} href={x.licUrl} rel="noreferrer">{x.lic}</a> : x.lic}</span></li>)}</ul>}</section></div></div>;
}
