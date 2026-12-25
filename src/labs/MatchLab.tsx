import { memo, useCallback, useMemo, useState } from "react";
import type { Delivery, LabMatch } from "../data/types";
import { aggBatting, aggBowling, dismissalKinds, extrasBreakdown, filterBalls, isFiltering, oversStr } from "../data/analytics";
import { short, type Match } from "../site/data";
import { useStore } from "../state/store";
import { FilterBar } from "../components/FilterBar";
import { Panel } from "../components/Panel";
import { StatTile } from "../components/Shell";
import { Worm } from "../viz/Worm";
import { Manhattan } from "../viz/Manhattan";
import { WagonWheel } from "../viz/WagonWheel";
import { PitchMap } from "../viz/PitchMap";
import { MatchupMatrix } from "../viz/MatchupMatrix";
import { Donut, MomentumChart, PartnershipFlow, SpellsTimeline } from "../viz/SmallCharts";
import { WinCurve } from "../viz/WinCurve";
import { Pick } from "../site/Pick";
import { Skyline } from "../site/match/Skyline";
import { BallDot, Strip } from "../site/match/Strip";
import { cardAt, type Replay } from "../site/match/replay";
import { PostReport, PreReport } from "./Reports";
import { Stage } from "./Stage";

/** Match Lab. Everything recomputes from the balls that pass the filters. */
export function MatchLab({ m, lab, r }: { m: Match; lab: LabMatch; r: Replay }) {
  const [view, setView] = useState<"post" | "pre">("post"), seek = useCallback((p: number) => { r.seek(p); document.getElementById("replay")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); }, [r.seek]); // eslint-disable-line react-hooks/exhaustive-deps
  const pos = r.intro ? r.N : r.pos;
  return <>
    <Stage title="Match report" tabs={<div className="chip-row">{(["pre", "post"] as const).map((k) => <button key={k} className={`chip ${view === k ? "active" : ""}`} aria-pressed={view === k} onClick={() => setView(k)}>{k === "post" ? "Post-match" : "Pre-match"}</button>)}</div>}>
      {(full) => (view === "post" ? <PostReport m={m} lab={lab} full={full} seek={seek} pos={pos} /> : <PreReport m={m} pre={m.pre} par={lab.fmt.par} />)}
    </Stage>
    <Jump prob={m.prob} />
    <FilterBar labels={lab.innings.map((q) => q.label)} />
    <Panels m={m} lab={lab} seek={seek} replay={<ReplayPanel m={m} lab={lab} r={r} pos={pos} seek={seek} />} />
  </>;
}

const JUMP: [string, string][] = [["Win probability", "Win probability"], ["The worm", "The worm"], ["Manhattan", "Runs by over"], ["Wagon", "Wagon wheel"], ["Pitch map", "Pitch map"], ["Who faced", "Matchups"], ["Partnerships", "Partnerships"], ["Momentum", "Momentum"], ["Bowling spells", "Bowling spells"]];
/** Phones only: the page is long, so its parts are one tap away. Charts on the way fill in as we pass, so aim again once they have. */
const Jump = ({ prob }: { prob: boolean }) => <nav className="jump" aria-label="Parts of this page">{JUMP.filter(([k]) => prob || k !== "Win probability").map(([k, l]) => <button key={k} className="chip" onClick={() => { const go = () => { const e = document.querySelector(`[data-panel^="${k}"]`); if (e) scrollTo(0, e.getBoundingClientRect().top + scrollY - 134); }; go(); setTimeout(go, 200); setTimeout(go, 600); }}>{l}</button>)}</nav>;

function ReplayPanel({ m, lab, r, pos, seek }: { m: Match; lab: LabMatch; r: Replay; pos: number; seek: (p: number) => void }) {
  const b = m.all[Math.max(0, pos - 1)], q = lab.innings[b.inn], I = m.I[b.inn], idx = b.i - I.start, C = cardAt(m, b.inn, pos), test = lab.fmt.key === "Test", span = test ? 60 : 30;
  const innings = useMemo(() => lab.innings.filter((x) => !x.so), [lab]), cursor = useMemo(() => (I.so ? null : { inn: b.inn, ball: idx }), [b.inn, idx, I.so]);
  let n = 0, runs = 0, w = 0; for (let j = idx; j >= 0 && n < span; j--) { const x = I.balls[j]; runs += x.r + x.x; w += x.wk.length ? 1 : 0; if (x.legal) n++; }
  const need = q.target != null ? q.target - b.tot : null, left = q.targetBalls - b.n, over = I.balls.slice(0, idx + 1).filter((x) => x.ov === b.ov), bat = (p: number) => C.bat.find((x) => x.p === p), bw = C.bowl.find((x) => x.p === b.bw)!;
  const big = useMemo(() => lab.keyMoments.slice(0, 5), [lab]);
  const worm = <Worm innings={innings} cursor={cursor} moments={m.prob ? undefined : big} seek={seek} />, wormSub = `Runs by over for each innings. Red dots are wickets.${m.prob ? "" : " The balls that shaped the match are named. We don't estimate win probability in Tests, where a draw is always possible."} Pick a point on a line for that over's balls.`;
  const deck = <div id="replay" className="replay">
      <div className="chip-row"><button className="btn" onClick={r.toggle}>{r.playing ? "Pause" : pos >= r.N ? "Watch it back" : "Play on"}</button>{[.5, 1, 3].map((x) => <button key={x} className={`chip ${r.speed === x ? "active" : ""}`} aria-pressed={r.speed === x} onClick={() => r.setSpeed(x)}>{x === .5 ? "½" : x}×</button>)}<span className="gap" />
        <button className="chip" onClick={() => r.seek(1)}>Start</button><button className="chip" onClick={() => r.seek(Math.max(1, pos - 1))} aria-label="Back one ball">−1 ball</button><button className="chip" onClick={() => r.seek(Math.min(r.N, pos + 1))} aria-label="Forward one ball">+1 ball</button><button className="chip" onClick={() => r.seek(r.N)}>End</button></div>
      <Strip m={m} r={r} />
      <div className="replay-strip"><div><div className="stat-label">{q.label}, {b.ov}.{b.b} overs</div><div className="stat-big" style={{ fontSize: 40 }}>{b.tot}<small>/{b.w}</small></div></div>
        <StatTile label="Run rate" value={(b.n ? (b.tot / b.n) * 6 : 0).toFixed(2)} /><StatTile label={`Last ${span / 6} overs`} value={`${runs}/${w}`} />
        {need != null && (need > 0 ? idx === I.balls.length - 1 ? <StatTile label={need === 1 ? "Scores" : "Fell short by"} value={need === 1 ? "Level" : need - 1} accent /> : <StatTile label="Needed" value={test ? String(need) : `${need} off ${Math.max(0, left)}`} accent sub={!test && left > 0 ? `${((need / left) * 6).toFixed(2)} an over` : undefined} /> : <StatTile label="Target" value="Done" accent />)}
        {[b.s, b.ns].map((p, i) => { const z = bat(p); return <StatTile key={i} label={short(m.pl[p].n) + (i ? "" : " *")} value={`${z?.r ?? 0}`} sub={`off ${z?.b ?? 0}`} />; })}<StatTile label={short(m.pl[b.bw].n)} value={`${bw.w}/${bw.r}`} sub={`${oversStr(bw.n)} overs`} />
        <div className="this-over"><div className="stat-label">This over</div><div className="balls">{over.map((x) => <BallDot key={x.i} b={x} />)}</div></div></div>
    </div>;
  return m.prob ? <><Panel title="Win probability" tier="DERIVED" wide sub={`Our estimate of each side's chance after every ball. Green is ${lab.short[0]} ahead, blue is ${lab.short[1]}. The named dots are the balls that moved it most: pick one, or any point on the curve, to take the replay there.`}><WinCurve innings={innings} codes={lab.short} moments={big} pos={pos} seek={seek} />{deck}</Panel><Panel title="The worm" tier="RECORDED" wide sub={wormSub}>{worm}</Panel></>
    : <Panel title="The worm" tier="RECORDED" wide sub={wormSub}>{worm}{deck}</Panel>;
}

const Panels = memo(function Panels({ m, lab, seek, replay }: { m: Match; lab: LabMatch; seek: (p: number) => void; replay: React.ReactNode }) {
  return <div className="grid grid-2">{replay}<Rest m={m} lab={lab} seek={seek} /></div>;
});

const Rest = memo(function Rest({ m, lab, seek }: { m: Match; lab: LabMatch; seek: (p: number) => void }) {
  const { filters, innings, openDrawer } = useStore(), { lookup, fmt } = lab, [who, setWho] = useState(""), [bowler, setBowler] = useState(""), [sky, setSky] = useState(false);
  const shown = useMemo(() => lab.innings.filter((q, i) => (innings ? i === innings - 1 : !q.so)), [lab, innings]);
  const slices = useMemo(() => shown.map((q) => filterBalls(q.deliveries, filters, lookup)), [shown, filters, lookup]), all = useMemo(() => slices.flat(), [slices]);
  const grid = useMemo(() => shown.map((q) => filterBalls(q.deliveries, { ...filters, batter: null, bowler: null }, lookup)), [shown, filters, lookup]);
  const names = (k: "bat" | "bwl") => { const c = new Map<string, number>(); for (const b of all) c.set(b[k], (c.get(b[k]) ?? 0) + (k === "bat" ? b.rb : 1)); return [...c].sort((a, b) => b[1] - a[1]).map((x) => x[0]); };
  const batters = useMemo(() => names("bat"), [all]), bowlers = useMemo(() => names("bwl"), [all]); // eslint-disable-line react-hooks/exhaustive-deps
  const wheel = useMemo(() => (who ? all.filter((b) => b.bat === who) : all), [all, who]), map = useMemo(() => (bowler ? all.filter((b) => b.bwl === bowler) : all), [all, bowler]);
  const extras = useMemo(() => extrasBreakdown(all), [all]), outs = useMemo(() => dismissalKinds(all), [all]), A = useMemo(() => aggBatting(all), [all]), B = useMemo(() => aggBowling(all), [all]);
  const pick = (v: string, set: (s: string) => void, L: string[], l: string) => <Pick label={l} value={L.includes(v) ? v : ""} onChange={set} options={[{ v: "", l }, ...L.map((n) => ({ v: n, l: n }))]} />;
  const list = (b: Delivery[]) => b.filter((d) => d.rb > 0).length;
  return <>
    {isFiltering(filters) && <p className="mono filtered">Filters are on. Every chart below uses the {all.length} balls that match.</p>}
    <Panel title="Manhattan" tier="RECORDED" wide sub={sky ? "Each tower is an over, one ring per innings. Drag to walk round, pick a tower to take the replay there." : "Runs in each over. Red dots are wickets. Pick an over for its balls."}><div className="chip-row" style={{ marginBottom: 10 }} data-noexport="1"><button className={`chip ${sky ? "" : "active"}`} aria-pressed={!sky} onClick={() => setSky(false)}>Bars</button><button className={`chip ${sky ? "active" : ""}`} aria-pressed={sky} onClick={() => setSky(true)}>3D stadium</button></div>{sky ? <Skyline m={m} pos={m.all.length} seek={seek} /> : <Manhattan balls={slices} innings={shown} />}</Panel>
    <Panel title="Wagon wheel" tier="MODELED" tierLabel="Modelled directions, real runs" n={list(wheel)} nUnit="scoring shots" sub="Where the runs probably went, estimated from batting hand, bowling type and the shot's value. Pick a wedge for its balls."><div className="chip-row" style={{ marginBottom: 8 }} data-noexport="1">{pick(who, setWho, batters, "All batters")}</div><WagonWheel balls={wheel} title={who || undefined} batHand={who ? lookup.get(who)?.bat : "R"} mixed={!batters.includes(who)} /></Panel>
    <Panel title="Pitch map" tier="MODELED" tierLabel="Modelled positions, real outcomes" n={map.length} sub="Where the ball probably pitched, estimated from bowling type and what happened. You are standing behind the bowler."><div className="chip-row" style={{ marginBottom: 8 }} data-noexport="1">{pick(bowler, setBowler, bowlers, "All bowlers")}</div><PitchMap balls={map} title={bowler || undefined} /></Panel>
    <Panel title="Who faced whom" tier="RECORDED" wide sub="Batters down, bowlers across. Pick a square and every chart on this page narrows to that contest."><div className="grid grid-2">{shown.map((q, i) => <MatchupMatrix key={q.label} balls={grid[i]} title={`${q.label} batting`} />)}</div></Panel>
    {shown.map((q, i) => <Panel key={q.label} title={`Partnerships: ${q.label}`} tier="RECORDED" sub="Runs and balls for each stand. Green is the first name's share, blue the second's."><PartnershipFlow balls={slices[i]} team={q.team} /></Panel>)}
    {shown.map((q) => <Panel key={`m${q.label}`} title={`Momentum: ${q.label}`} tier="DERIVED" sub={`Run rate over the last ${fmt.win} balls, against ${q.target && fmt.key !== "Test" ? "the rate required" : "the innings' own average"}.`}><MomentumChart balls={q.deliveries} target={fmt.key === "Test" ? null : q.target} targetBalls={q.targetBalls} label={q.label} /></Panel>)}
    <Panel title="Bowling spells" tier="DERIVED" wide sub="One lane per bowler. Brighter is cheaper, and red dots are wickets. Pick a spell for its balls."><div className="grid grid-2">{shown.map((q, i) => <SpellsTimeline key={q.label} balls={slices[i]} title={`Against ${q.label}`} />)}</div></Panel>
    <Panel title="Control panel" tier="RECORDED" sub="The balls that match the filters, in five numbers."><div className="tiles"><StatTile label="Dot balls, %" value={A.dotPct} /><StatTile label="Boundaries, %" value={A.boundaryPct} accent /><StatTile label="Runs an over" value={B.econ} decimals={2} /><StatTile label="Fours" value={A.fours} /><StatTile label="Sixes" value={A.sixes} /></div><button className="chip" style={{ marginTop: 16 }} onClick={() => openDrawer({ title: "Every ball in this slice", balls: all })}>Show all {all.length} balls</button></Panel>
    <Panel title="Extras and dismissals" tier="RECORDED" sub="How the extras and wickets break down."><div className="tiles"><Donut data={extras as unknown as Record<string, number>} title="Extras" /><Donut data={outs} title="Wickets" /></div></Panel>
  </>;
});
