import type { ReactNode } from "react";
import { gender, overs, short, span, type Match } from "../data";
import { A } from "../router";
import { Flag } from "./Flag";
import type { Replay, State } from "./replay";

/** The scoreboard shell every page shares: two flags in the wind, black between them, scores on the black. */
export function Board({ codes, top, left, right, mid, foot, tall, still }: { codes: [string, string]; top: [ReactNode, ReactNode]; left: ReactNode; right: ReactNode; mid?: ReactNode; foot?: ReactNode; tall?: boolean; /** too far off screen to be worth flying */ still?: boolean }) {
  return <div className={`board ${tall ? "tall" : ""}`}><div className="board-stage">{!still && <><Flag code={codes[0]} /><Flag code={codes[1]} flip /></>}
    <div className="board-in wrap"><div className="board-top"><span>{top[0]}</span><span className="r">{top[1]}</span></div><div className="board-row"><div className="bt">{left}</div><div className="bm">{mid}</div><div className="bt r">{right}</div></div></div></div>{foot}</div>;
}
/** Two-way bar: the first side's share in green, the other's in blue. */
export function Tug({ a, codes, label, vals = [`${Math.round(a)}%`, `${Math.round(100 - a)}%`] }: { a: number; codes: [string, string]; label: string; vals?: [string, string] }) {
  return <div className="tugbar" role="img" aria-label={`${label}: ${codes[0]} ${vals[0]}, ${codes[1]} ${vals[1]}`}><b>{codes[0]} {vals[0]}</b><i><u style={{ width: `${a}%` }} /></i><b className="b">{vals[1]} {codes[1]}</b><span>{label}</span></div>;
}

export function MatchHero({ m, s, r }: { m: Match; s: State; r: Replay }) {
  const done = r.pos >= r.N, b = s.b, ev = r.key.get(r.pos - 1), test = m.type === "Test";
  const word = r.playing && b ? (b.wk.some((w) => w[1] !== "retired hurt") ? "WICKET" : m.prob && b.six ? "SIX" : m.prob && b.four ? "FOUR" : ev && /hundred/.test(ev[2]) ? "HUNDRED" : null) : null;
  const side = (t: 0 | 1) => {
    const mine = m.I.map((q, i) => ({ q, i, x: s.tot[i] })).filter((z) => z.q.t === t && z.x && !z.q.so), cur = mine.at(-1), on = done ? m.win === t : m.I[s.inn].t === t;
    const f = (z: (typeof mine)[0], end: boolean) => [z.x!.tot, z.x!.w === 10 ? "" : `/${z.x!.w}${z.q.dec && end ? "d" : ""}`] as const;
    return <div className={on ? "on" : ""}><span className="code d">{m.teams[t].c}</span>{test && <span className="past d">{mine.slice(0, -1).map((z) => f(z, true).join("")).join(" & ")}{mine.length > 1 ? " &" : ""}</span>}<span className="big d">{cur ? <>{f(cur, cur.i < s.inn || done)[0]}<small>{f(cur, cur.i < s.inn || done)[1]}</small></> : "–"}</span><span className="ovs">{cur ? `${overs(cur.x!.n)} overs` : "Yet to bat"}</span></div>;
  };
  const tgt = m.I[s.inn].tg?.[0], need = tgt && b && !done ? tgt - b.tot : 0, left = tgt && b ? Math.round((m.I[s.inn].tg![1] ?? 0) * 6) - b.n : 0, lead = s.lead ? `${m.teams[s.lead > 0 ? 0 : 1].n} lead by ${Math.abs(s.lead)}` : "Scores level";
  return <Board codes={[m.teams[0].c, m.teams[1].c]} top={[<><b><A className="tour" to={`/series/${m.sid}`}>{m.event}</A></b><small>{m.no}{gender(m) && `, ${gender(m)}`}</small></>, <><b className="hide-s">{m.venue}</b><small>{span(m.date, m.end)}</small></>]} left={side(0)} right={side(1)}
    foot={<><div className="board-foot"><div className="wrap"><p className="res d">{done ? m.res : ev ? ev[3] : b ? `${short(m.pl[b.bw].n)} to ${short(m.pl[b.s].n)}` : ""}</p>
      {done ? <p className="mute">{m.pom?.length ? `Player of the match: ${m.pom.map((p) => p.n).join(", ")}` : m.venue}</p> : m.prob ? <Tug a={s.p} codes={[m.teams[0].c, m.teams[1].c]} label={need > 0 ? `${need} needed from ${left}` : "Estimated win chance"} /> : <p className="mute">{lead}</p>}</div></div>
      {word && <div className={`flash d ${word === "WICKET" ? "wk" : ""} ${word.length > 5 ? "long" : ""}`} key={r.pos} aria-hidden="true">{word}</div>}<p className="sr" aria-live="polite">{r.playing ? ev?.[3] ?? "" : done ? m.res : ""}</p></>} />;
}
