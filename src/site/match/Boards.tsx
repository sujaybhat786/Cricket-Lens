import { day, dayYear, overs, type Fixture } from "../data";
import { stuck, useReading, type LiveMatch } from "../live";
import { local, phase, useNow } from "../pages/parts";
import { Board, Tug } from "./Hero";

export const pulse = <i className="pulse" aria-hidden="true" />;
/** A live match on the big board. */
export function LiveBoard({ m, f }: { m: LiveMatch; f?: Fixture }) {
  const R = useReading(m)!, { cur } = R, still = stuck(m, useNow(30000)), side = (t: 0 | 1) => {
    const S = m.sc.filter((x) => x.t === t), z = S.at(-1);
    return <div className={(m.ended ? new RegExp(`^${m.teams[t].n}.* won`, "i").test(m.status) : cur?.t === t) ? "on" : ""}><span className="code d">{m.teams[t].c}</span>{S.length > 1 && <span className="past d">{S.slice(0, -1).map((x) => `${x.r}${x.w < 10 ? `/${x.w}` : ""}`).join(" & ")} &</span>}<span className="big d">{z ? <>{z.r}<small>{z.w < 10 ? `/${z.w}` : ""}</small></> : "–"}</span><span className="ovs">{z ? `${overs(z.n)} overs` : m.ended ? "Did not bat" : "Yet to bat"}</span></div>;
  };
  const lead = !cur || m.type !== "Test" || /\b(lead|trail)/i.test(m.status) ? "" : R.lead > 0 ? `${m.teams[cur.t].n} lead by ${R.lead}` : R.lead < 0 ? `${m.teams[cur.t].n} trail by ${-R.lead}` : "Scores level";
  return <Board codes={[m.teams[0].c, m.teams[1].c]} top={[<><b>{f?.event || m.ev || "International"}</b><small>{m.ended ? "Finished" : still ? <span className="still">Score paused</span> : <span className="livetag">{pulse}Live</span>}{(f?.no || m.no || m.type) && `, ${f?.no || m.no || m.type}`}{m.g === "f" && ", Women"}</small></>, <><b className="hide-s">{f?.venue ?? m.venue.split(", ")[0]}</b><small>{f?.city ?? m.venue.split(", ").at(-1)}</small></>]} left={side(0)} right={side(1)}
    foot={<div className="board-foot"><div className="wrap"><p className="res d">{m.status}</p>{R.win != null ? <Tug a={R.win} codes={[m.teams[0].c, m.teams[1].c]} label="Estimated win chance" /> : <p className="mute">{m.ended ? "" : lead || (R.rate ? `${R.rate.toFixed(2)} runs an over` : "")}</p>}</div></div>} />;
}

export function Clock({ ms }: { ms: number }) {
  const s = Math.max(0, Math.floor(ms / 1000)), P: [number, string][] = [[Math.floor(s / 86400), "days"], [Math.floor(s / 3600) % 24, "hours"], [Math.floor(s / 60) % 60, "mins"], [s % 60, "secs"]];
  return <div className="clock" role="timer" aria-label={`Starts in ${P.slice(0, 3).map(([v, l]) => `${v} ${l}`).join(", ")}`}>{P.map(([v, l]) => <span key={l} aria-hidden="true"><b className="d">{String(v).padStart(2, "0")}</b><small>{l}</small></span>)}</div>;
}
/** A match that has not started, or has finished and is waiting for its records. */
export function FixtureBoard({ f, pom }: { f: Fixture; pom?: string }) {
  const now = useNow(), p = phase(f, now), side = (t: 0 | 1) => <><span className="code d xl">{f.teams[t].c}</span>{f.scores?.[t] && <span className="past d">{f.scores[t]}</span>}</>;
  return <Board tall codes={[f.teams[0].c, f.teams[1].c]} top={[<><b>{f.event}</b><small>{f.no}</small></>, <><b className="hide-s">{f.venue}</b><small>{f.city}</small></>]} left={side(0)} right={side(1)}
    foot={<div className="board-foot"><div className="wrap">{p === "soon" && f.start ? <Clock ms={Date.parse(f.start) - now} /> : <p className="res d">{p === "result" ? f.result : p === "on" ? "Being played now" : p === "soon" ? dayYear(f.date) : "Finished"}</p>}<p className="mute">{p === "soon" ? `${day(f.start ?? f.date)}, ${local(f)}${f.start ? " your time" : ""}` : p === "result" ? (pom ? `Player of the match: ${pom}` : "") : "Ball-by-ball records usually arrive a day or two after the match."}</p></div></div>} />;
}
