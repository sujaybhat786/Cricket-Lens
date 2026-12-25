import { useEffect, useMemo, useState } from "react";
import { day, dayYear, useData, type Preview } from "../data";
import { A } from "../router";
import { Face, Failed, Loading } from "../ui";
import { Tug } from "../match/Hero";
import { FixtureBoard } from "../match/Boards";
import { fromFixture, settle } from "../results";
import { LiveFull, PostMatch } from "../match/LiveWindow";
import { Mini } from "../match/Flag";
import { fmtOf, type Fmt } from "../../data/format";
import type { TeamBook } from "../../data/types";
import { Lab } from "../../labs/Lab";
import { BattleCard, GroundTiles } from "../../labs/Reports";
import { Desk, Heat, type Pair } from "../../labs/Desk";
import { describe } from "../../labs/PlayerLab";
import { PhaseBars } from "../../labs/TeamLab";
import { rate, teamRadar } from "../../labs/skills";
import { Panel } from "../../components/Panel";
import { ParBand, Totals } from "../../viz/Ground";
import { Radar } from "../../viz/SmallCharts";
import { isFixture, useLive } from "../live";
import { DoneFace, phase } from "./parts";
import { useTitle } from "../title";

export default function PreviewPage({ id }: { id: string }) {
  const { data: f, error, retry } = useData<Preview>(`f/${id}.json`);
  useTitle(f && `${f.teams[0].n} v ${f.teams[1].n}, ${f.no}: ${f.result ?? "preview"}`);
  if (error) return <Failed error={error} retry={retry} what="fixture" />;
  return f ? <Body f={f} /> : <Loading what="Building the preview" />;
}

function wire(f: Preview, fmt: Fmt, book?: TeamBook) {
  const out: [head: string, n: string, text: string][] = [], [a, b] = f.teams, H = f.h2h, big = [...f.battles].filter((x) => x.o >= 2).sort((x, y) => y.o - x.o || x.b - y.b)[0], hit = [...f.battles].filter((x) => x.b >= 20 && x !== big).sort((x, y) => y.r / y.b / (1 + y.o) - x.r / x.b / (1 + x.o))[0];
  if (big) out.push(["Bowler on top", `${big.o}`, `times ${big.y.n} has dismissed ${big.x.n}, in ${big.b} balls`]);
  if (hit) out.push(["Batter on top", `${Math.round((100 * hit.r) / hit.b)}`, `is ${hit.x.n}'s strike rate against ${hit.y.n}: ${hit.r} off ${hit.b}${hit.o ? `, out ${hit.o === 1 ? "once" : `${hit.o} times`}` : ", never out"}`]);
  if (H.n) { const l = H.w[0] >= H.w[1] ? 0 : 1; out.push(["Head to head", `${H.w[l]}–${H.w[1 - l]}`, H.w[0] === H.w[1] ? `level between ${a.n} and ${b.n} in ${f.type}s since ${H.since}` : `to ${f.teams[l].n} in ${f.type}s between them since ${H.since}`]); }
  if (f.v?.avg) out.push(["First innings here", `${f.v.avg}`, `is the average first innings here, from ${f.v.m} ${f.type}${f.v.m === 1 ? "" : "s"}${f.v.m < 5 ? ". A small sample" : ""}`]);
  if (f.toss.n >= 4) { const bat = f.toss.bat * 2 >= f.toss.n; out.push(["At the toss", `${bat ? f.toss.bat : f.toss.n - f.toss.bat}/${f.toss.n}`, `captains who won the toss here chose to ${bat ? "bat" : "bowl"}, and toss winners won ${f.toss.won} of those matches`]); }
  const T = book && f.teams.map((t) => book.teams.find((x) => x.c === t.c)); if (T?.[0] && T[1]) { const d = T.map((t) => rate(t!.bowl[2]) ?? 0), i = d[0] <= d[1] ? 0 : 1; if (d[0] && d[1]) out.push([`${fmt.names[2]} overs`, `${d[i]}`, `an over is all ${f.teams[i].n} concede in the ${fmt.names[2].toLowerCase()} overs. ${f.teams[1 - i].n} concede ${d[1 - i]}`]); }
  return out.slice(0, 6);
}

function Body({ f: given }: { f: Preview }) {
  const L = useLive(45), f = useMemo(() => settle(given, L.all), [given, L.all]), [view, setView] = useState<"post" | "pre">("post"), after = L.all?.find((m) => m.ended && isFixture(m, f)), pre = !f.result || view === "pre";
  const fmt = fmtOf(f.type), [a, b] = f.teams, book = useData<TeamBook>(`t/${f.b}.json`).data, live = L.now.find((m) => isFixture(m, f));
  const first = f.battles[0], [pair, setPair] = useState<Pair>(() => first ? { x: first.x.i, y: first.y.i } : { x: [...f.squad[a.c]].sort((p, q) => q.s[0] - p.s[0])[0]?.i ?? "", y: [...f.squad[b.c]].sort((p, q) => q.s[2] - p.s[2])[0]?.i ?? "" }), [edge, setEdge] = useState<"all" | "bat" | "ball">("all"), [more, setMore] = useState(false), W = useMemo(() => wire(f, fmt, book), [f, fmt, book]);
  const H = f.h2h, dec = H.w[0] + H.w[1], T = f.teams.map((t) => book?.teams.find((x) => x.c === t.c)), battles = f.battles.filter((x) => edge === "all" || (edge === "bat" ? !x.o || x.b / x.o > fmt.bat.resist[1] : x.o >= 2)), pick = (p: Pair) => { setPair(p); document.getElementById("desk")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  useEffect(() => { document.documentElement.scrollTop = 0; }, []);
  return <><h1 className="sr">{a.n} v {b.n}, {f.no}, {f.venue}, {f.city}</h1>{live ? <LiveFull m={live} f={f} at={L.at} bad={L.bad} /> : f.result ? <DoneFace d={fromFixture(f)} /> : <FixtureBoard f={f} />}{L.wait && phase(f, Date.now()) === "on" ? <Loading what="Getting the score" /> : null}
    {f.result && <div className="wrap wider report"><div className="head"><h2 className="d h2">Match report</h2><div className="seg" role="group" aria-label="Match report">{(["pre", "post"] as const).map((k) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)}>{k === "pre" ? "Pre-match" : "Post-match"}</button>)}</div></div>
      {view === "post" ? <>{after ? <PostMatch m={after} at={L.at} /> : !L.wait && <p className="note">{f.result}{f.pom && `. ${f.pom} was player of the match`}. The scorecard appears as soon as our source has it.</p>}<p className="note awaiting">The ball-by-ball record for this match hasn't been published yet. When it is, usually within a few days, this page becomes the full Match Lab: replay, win probability, wagon wheels and every matchup.</p></> : <p className="lede">How it looked before the first ball. Nothing from this match is counted here.</p>}</div>}
    <Lab f={fmt} k={f.id}><div className="wrap wider" hidden={!pre || L.wait && phase(f, Date.now()) === "on"} style={{ paddingTop: 22 }}>
      <section className="facts">{live && <h2 className="d h2">Before the match</h2>}<div className="wire">{W.map(([h, n, t]) => <div key={t}><h3>{h}</h3><b>{n}</b><p>{t}</p></div>)}</div></section>
      <div className="grid grid-2">
        <Panel title="Head to head" tier="RECORDED" n={H.n} nUnit={H.n === 1 ? "match" : "matches"} sub={H.n ? `${f.type}s since ${H.since}${H.n - dec ? `. ${H.n - dec} had no winner` : ""}.` : undefined}>{dec > 0 ? <Tug a={(100 * H.w[0]) / dec} codes={[a.c, b.c]} vals={[`${H.w[0]}`, `${H.w[1]}`]} label="Wins" /> : <p className="scout-note">No earlier {f.type}s between them in our records.</p>}<h4 className="mini" style={{ marginTop: 20 }}>Last meetings</h4>{H.last.map((x) => <p key={x.date + x.res} className="ln">{x.id ? <A to={`/match/${x.id}`} style={{ textDecoration: "underline" }}>{x.res}</A> : x.res}<span>{x.city}, {dayYear(x.date)}</span></p>)}</Panel>
        <Panel title="Form" tier="RECORDED" sub="The last five, oldest first.">{f.teams.map((t) => <div key={t.c} className="formrow"><b><Mini c={t.c} />{t.n}</b>{f.form[t.c].map(([mid, r, o, d, res]) => { const e = <><b>{r === "W" ? "Won" : r === "L" ? "Lost" : r === "D" ? "Drew" : "No result"}</b>v {o}<small>{res}</small></>; return mid ? <A key={d} className={`fm ${r}`} to={`/match/${mid}`}>{e}</A> : <span key={d} className={`fm ${r}`}>{e}</span>; })}</div>)}</Panel>
        <Panel title="Battles inside the match" tier="RECORDED" wide sub={`Every ball between them in our ${f.type === "T20I" ? "T20 international and IPL" : f.type} records, oldest first. ${f.announced ? "From the announced squads." : "Based on each side's last XI, so teams may change."}`}><div className="chip-row" style={{ marginBottom: 14 }}>{([["all", "All"], ["bat", "Batter on top"], ["ball", "Bowler on top"]] as const).map(([k, l]) => <button key={k} className={`chip ${edge === k ? "active" : ""}`} aria-pressed={edge === k} onClick={() => setEdge(k)}>{l}</button>)}</div>{battles.length ? <div className="battles">{battles.slice(0, more ? 99 : 6).map((x) => <div key={x.x.i + x.y.i}><BattleCard b={x} par={fmt.par} seq /><button className="chip" style={{ marginTop: 8 }} onClick={() => pick({ x: x.x.i, y: x.y.i })}>Open in the scouting desk</button></div>)}{battles.length > 6 && <button className="btn q" onClick={() => setMore(!more)}>{more ? "Show fewer" : `Show all ${battles.length} battles`}</button>}</div> : <p className="scout-note">{f.battles.length ? "None fit that filter." : "None of these players have faced each other often enough to compare."}</p>}</Panel>
        <Panel title="Matchup grid" tier="RECORDED" wide sub={`Runs and balls. Green is faster than ${fmt.par} per 100 balls, red is slower, and pale squares are small samples. A red ring means a dismissal. Pick a square to scout it.`}><div className="grid grid-2">{([0, 1] as const).map((s) => <div key={s}><h4 className="mini">{f.teams[s].n} batting</h4><Heat f={f} side={s} pair={pair} pick={pick} fmt={fmt} /></div>)}</div></Panel>
        <div id="desk" style={{ gridColumn: "1 / -1", scrollMarginTop: 76 }}><Desk f={f} fmt={fmt} pair={pair} pick={setPair} /></div>
        {T[0] && T[1] && book && <><Panel title="Shape against shape" tier="DERIVED" sub={`${a.n} in green, ${b.n} in purple. From ${T[0].m.length} and ${T[1].m.length} matches since ${dayYear(book.since)}.`}><Radar axes={teamRadar(T[0], book, fmt)} ghost={teamRadar(T[1], book, fmt)} name={a.n} ghostName={b.n} /></Panel><Panel title="Phase by phase" tier="DERIVED" sub="Runs an over with the bat, and conceded with the ball."><div className="grid grid-2">{[T[0], T[1]].map((t) => <div key={t!.c}><h4 className="mini">{t!.n}</h4><PhaseBars t={t!} b={book} f={fmt} /></div>)}</div></Panel></>}
        {f.par && <Panel title="What a good score looks like" tier="DERIVED" n={f.par.n} nUnit="innings" sub={f.par.where === "ground" ? `First innings at ${f.venue}. The band holds the middle half of them.` : `Not enough matches here, so this uses first innings by these two sides. The band holds the middle half.`}><ParBand {...f.par} /></Panel>}
        <Panel title="The ground" tier="RECORDED" sub={`${f.venue}, ${f.city}.`}><GroundTiles v={f.v} type={f.type} />{f.par && f.par.tot.length > 2 && <><h4 className="mini" style={{ marginTop: 20 }}>First-innings totals{f.par.where === "sides" && " by these sides"}</h4><Totals tot={f.par.tot} /></>}</Panel>
        {f.teams.map((t) => <Panel key={t.c} title={`${t.n} ${f.announced ? "squad" : "last XI"}`} tier="RECORDED" sub={`${f.announced ? "" : `From the ${f.type} against ${f.from[t.c][1]} on ${day(f.from[t.c][0])}, so expect changes. `}${fmt.label} runs and wickets in our records.`}><div className="squad">{[...f.squad[t.c]].map((p) => <A key={p.i} to={`/player/${p.i}`}><Face p={p} /><span><b>{p.n}</b><small>{describe(p)}</small></span><span className="num mono">{p.s[1] > 0 && <>{p.s[0]} runs<br /></>}{p.s[4] >= 12 && `${p.s[2]} wkts`}</span></A>)}</div></Panel>)}
      </div></div></Lab></>;
}
