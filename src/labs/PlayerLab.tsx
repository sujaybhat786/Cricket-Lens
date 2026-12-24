import { useEffect, useMemo, useState } from "react";
import type { Player, TeamBook } from "../data/types";
import { BOWL_TYPE_LABELS } from "../data/types";
import { aggBatting, aggBowling, filterBalls, oversStr } from "../data/analytics";
import { buckets, toPlayer, type Dossier, type PlayerRow } from "../data/adapt";
import { FMT, FmtCtx, useFmt, type Fmt } from "../data/format";
import { useData } from "../site/data";
import { A } from "../site/router";
import { useStore } from "../state/store";
import { FilterBar } from "../components/FilterBar";
import { Panel } from "../components/Panel";
import { StatTile } from "../components/Shell";
import { WagonWheel } from "../viz/WagonWheel";
import { PitchMap } from "../viz/PitchMap";
import { AccelCurve, Donut, InningsStrip, Radar } from "../viz/SmallCharts";
import { batterNotes, batterRadar, bookOf, bowlerNote, bowlerRadar } from "./skills";
import { hand } from "./Reports";

const KEYS = ["T20", "ODI", "Test"] as const;
export const describe = (p: { h?: string; b?: string; w?: 1 }) => [hand(p.h), p.b && BOWL_TYPE_LABELS[p.b], p.w && "Keeper"].filter(Boolean).join(", ");
const line = (r?: number[]) => (r ? [r[1] >= 12 && `${r[0]} runs at ${((100 * r[0]) / r[1]).toFixed(0)}`, r[4] >= 12 && `${r[2]} wkts at ${((6 * r[3]) / r[4]).toFixed(1)}`].filter(Boolean).join(", ") : "");

/** Player Lab. Opens on the players of this match; search reaches everyone we hold a dossier for. */
export function PlayerLab({ ids, g, star, hint = "The players in this match. Search for anyone else." }: { ids: string[]; g: string; star?: string; hint?: string }) {
  const base = useFmt(), all = useData<PlayerRow[]>("players.json"), { playerId, setPlayer, comparePlayerId, setComparePlayer } = useStore(), [q, setQ] = useState(""), [pick, setPick] = useState<Fmt["key"] | null>(null);
  const pool = useMemo(() => (all.data ?? []).filter((p) => (p.g ?? "m") === g), [all.data, g]), byId = useMemo(() => new Map(pool.map((p) => [p.i, p])), [pool]);
  const weight = (p: PlayerRow) => { const r = p.f[base.key]; return r ? r[0] + r[2] * 25 : 0; };
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return s ? pool.filter((p) => p.n.toLowerCase().includes(s) || p.t.toLowerCase() === s).sort((a, b) => weight(b) - weight(a)).slice(0, 30) : ids.map((i) => byId.get(i)).filter((p): p is PlayerRow => !!p).sort((a, b) => weight(b) - weight(a)); }, [q, pool, byId, ids, base]); // eslint-disable-line react-hooks/exhaustive-deps
  const id = playerId ?? (star && byId.has(star) ? star : list[0]?.i) ?? null, row = id ? byId.get(id) : undefined, keys = KEYS.filter((k) => row?.f[k]), key = pick && keys.includes(pick) ? pick : keys.includes(base.key) ? base.key : keys[0], f = key ? FMT[key] : base;
  const d = useData<Dossier>(id ? `l/${id}.json` : null), c = useData<Dossier>(comparePlayerId ? `l/${comparePlayerId}.json` : null), book = useData<TeamBook>(`t/${bookOf(f.key === "T20" ? "T20I" : f.key, g)}.json`);
  const p = useMemo(() => (d.data ? toPlayer(d.data, f, row) : null), [d.data, f, row]), cmp = useMemo(() => (c.data?.f[f.key] ? toPlayer(c.data, f) : null), [c.data, f]);
  return <section aria-label="Player Lab">
    <div className="finder"><input className="input" type="search" aria-label="Search any player" placeholder="Search any player" value={q} onChange={(e) => setQ(e.target.value)} /><p className="mono hint">{q ? `${list.length} match${list.length === 1 ? "" : "es"}` : hint}</p></div>
    <div className="reel">{list.map((x) => <button key={x.i} className={`picker-card ${id === x.i ? "selected" : ""}`} aria-pressed={id === x.i} onClick={() => setPlayer(x.i)}><b>{x.n}</b><small>{x.t}, {describe(x as never)}</small><small className="mono">{line(x.f[base.key])}</small></button>)}{all.data && !list.length && <p className="scout-note warn">{q ? "No player by that name in our records." : "We hold no dossiers for these players."}</p>}</div>
    {all.error || d.error ? <p className="scout-note warn">That player's record didn't load. <button className="chip" onClick={() => { all.retry(); d.retry(); }}>Try again</button></p> : !p ? <div className="panel" style={{ minHeight: 420 }}>Loading the dossier</div>
      : <FmtCtx.Provider value={f}><Dossiers key={p.id} p={p} cmp={cmp} f={f} book={book.data} tools={<><div className="chip-row" role="group" aria-label="Format">{keys.map((k) => <button key={k} className={`chip ${k === f.key ? "active" : ""}`} aria-pressed={k === f.key} onClick={() => setPick(k)}>{k === "T20" ? "T20 and IPL" : k}</button>)}</div>
        <select className="select" aria-label="Compare with" value={comparePlayerId ?? ""} onChange={(e) => setComparePlayer(e.target.value || null)}><option value="">Compare with</option>{pool.filter((x) => x.i !== id && x.f[f.key] && ((x.f[f.key]![1] >= 60) || x.f[f.key]![4] >= 60)).map((x) => <option key={x.i} value={x.i}>{x.n}</option>)}</select></>} /></FmtCtx.Provider>}
  </section>;
}

function Dossiers({ p, cmp, f, book, tools }: { p: Player; cmp: Player | null; f: Fmt; book?: TeamBook; tools: React.ReactNode }) {
  const [view, setView] = useState<"bat" | "bowl">(p.role === "bowler" ? "bowl" : "bat"), filters = useStore((s) => s.filters);
  const bat = useMemo(() => filterBalls(p.balls.bat, { ...filters, batter: null, bowler: null }, p.lookup), [p, filters]), bowl = useMemo(() => filterBalls(p.balls.bowl, { ...filters, batter: null, bowler: null }, p.lookup), [p, filters]), fb = aggBatting(bat, p.name), fw = aggBowling(bowl), B = p.batting, W = p.bowling, notes = batterNotes(p, f), cap = bowlerNote(p, f), last = (s: string) => s.split(" ").pop()!;
  useEffect(() => { if (view === "bat" ? !B.overall.balls : !W.overall.balls) setView(B.overall.balls ? "bat" : "bowl"); }, [view, B, W]);
  const tone = (v: number | null, good: boolean, bad: boolean) => <td className="mono" style={{ color: good ? "var(--accent)" : bad ? "var(--wicket)" : undefined }}>{v ?? "–"}</td>;
  const avg = book?.acc.map(([r, b], i) => ({ bucket: buckets(f)[i], sr: b ? +((100 * r) / b).toFixed(1) : null, balls: b })) ?? [];
  return <>
    <div className="panel ident"><div><h2>{p.name}</h2><p className="mono hint">{[p.team, describe({ h: p.meta.bat, b: p.meta.bowl ?? undefined, w: p.meta.wk ? 1 : undefined }), `${p.matches} matches, ${p.span[0].slice(0, 7)} to ${p.span[1].slice(0, 7)}`].filter(Boolean).join(", ")}{p.meta.uncertain && ". Batting hand or bowling type not confirmed"}</p>
      <div className="chip-row" style={{ marginTop: 12 }}>{B.overall.balls > 0 && <button className={`chip ${view === "bat" ? "active" : ""}`} aria-pressed={view === "bat"} onClick={() => setView("bat")}>Batting</button>}{W.overall.balls > 0 && <button className={`chip ${view === "bowl" ? "active" : ""}`} aria-pressed={view === "bowl"} onClick={() => setView("bowl")}>Bowling</button>}{tools}<A className="chip" to={`/player/${p.id}`}>Full record</A></div></div>
      <div className="tiles">{view === "bat" ? <><StatTile label="Runs" value={B.overall.runs} accent /><StatTile label="Average" value={B.overall.avg} /><StatTile label="Strike rate" value={B.overall.sr} /><StatTile label="Boundaries, %" value={B.overall.boundaryPct} /><StatTile label="Dots, %" value={B.overall.dotPct} /></> : <><StatTile label="Wickets" value={W.overall.wkts} accent /><StatTile label="Runs an over" value={W.overall.econ} decimals={2} /><StatTile label="Balls a wicket" value={W.overall.sr} /><StatTile label="Dots, %" value={W.overall.dotPct} /><StatTile label="Overs" value={oversStr(W.overall.balls)} /></>}</div></div>
    <p className="mono hint" style={{ margin: "-6px 0 14px" }}>Up to about the last 1,200 balls in this format, so recent form counts most.</p>
    <FilterBar />
    <div className="grid grid-2">{view === "bat" ? <>
      <Panel title="Batting shape" tier="DERIVED" n={B.overall.balls} sub="Six skills, each scaled for this format. Touch or point at a corner for the number behind it."><Radar axes={batterRadar(p, f)} ghost={cmp?.batting.overall.balls ? batterRadar(cmp, f) : null} name={p.name} ghostName={cmp?.name} />{(notes.good || notes.bad) && <div className="stack" style={{ marginTop: 14 }}>{notes.good && <p className="scout-note">{notes.good}</p>}{notes.bad && <p className="scout-note warn">{notes.bad}</p>}</div>}</Panel>
      <Panel title="Wagon wheel" tier="MODELED" tierLabel="Modelled directions, real runs" n={bat.filter((b) => b.rb > 0).length} nUnit="scoring shots" sub="All innings together. The filters above change it."><WagonWheel balls={bat} title={p.name} batHand={p.meta.bat} /><p className="mono hint" style={{ textAlign: "center", marginTop: 6 }}>{fb.runs} runs off {fb.balls} balls, strike rate {fb.sr ?? "–"}</p></Panel>
      <Panel title="Dismissals" tier="RECORDED" sub="How each innings ended, and when."><Donut data={B.dismissals} title="Out" /><div className="tiles" style={{ marginTop: 16 }}>{f.names.map((n, i) => <StatTile key={n} label={n} value={B.dismissalPhase[i + 1] ?? 0} />)}</div></Panel>
      <Panel title="Settling in" tier="DERIVED" sub={`Strike rate by balls faced, against the average for ${book?.key.endsWith("_f") ? "women's" : "men's"} ${f.key === "T20" ? "T20 internationals" : f.key + "s"}.`}><AccelCurve own={B.acceleration} ghost={cmp?.batting.overall.balls ? cmp.batting.acceleration : null} ownName={last(p.name)} ghostName={cmp ? last(cmp.name) : undefined} compAvg={avg} /></Panel>
      <Panel title="Comfort and danger" tier="DERIVED" sub="By bowling type, then the bowlers faced most."><table className="data-table"><thead><tr><th>Bowling</th><th>Runs</th><th>Balls</th><th>SR</th><th>Out</th></tr></thead><tbody>{Object.entries(B.vsType).filter(([t, a]) => t !== "unknown" && a.balls >= 6).sort((a, b) => b[1].balls - a[1].balls).map(([t, a]) => <tr key={t}><td>{BOWL_TYPE_LABELS[t] ?? t}</td><td>{a.runs}</td><td>{a.balls}</td>{tone(a.sr, (a.sr ?? 0) >= f.bat.good, (a.sr ?? 0) < f.bat.bad)}<td>{a.outs || "–"}</td></tr>)}</tbody></table>
        <table className="data-table" style={{ marginTop: 16 }}><thead><tr><th>Bowler</th><th>Runs</th><th>Balls</th><th>SR</th><th>Out</th></tr></thead><tbody>{B.vsBowlers.slice(0, 12).map((a) => <tr key={a.name}><td>{a.name}</td><td>{a.runs}</td><td>{a.balls}</td>{tone(a.sr, (a.sr ?? 0) >= f.bat.good && !a.outs, (a.sr ?? 0) < f.bat.bad || a.outs >= 2)}<td>{a.outs || "–"}</td></tr>)}</tbody></table></Panel>
      <Panel title="Innings by innings" tier="RECORDED" sub="Each spark is one innings, newest first. A red end is a dismissal."><InningsStrip innings={B.innings} /></Panel>
    </> : <>
      <Panel title="Bowling shape" tier="DERIVED" n={W.overall.balls} sub="Six skills, each scaled for this format. Further out is always better."><Radar axes={bowlerRadar(p, f)} ghost={cmp?.bowling.overall.balls ? bowlerRadar(cmp, f) : null} name={p.name} ghostName={cmp?.name} />{cap && <p className="scout-note" style={{ marginTop: 14 }}>{cap}</p>}</Panel>
      <Panel title="Pitch map" tier="MODELED" tierLabel="Modelled positions, real outcomes" n={bowl.length} sub="Every ball that matches the filters above."><PitchMap balls={bowl} title={p.name} /><p className="mono hint" style={{ textAlign: "center", marginTop: 6 }}>{fw.wkts} wickets, {fw.econ ?? "–"} an over, {oversStr(fw.balls)} overs</p></Panel>
      <Panel title="Wickets" tier="RECORDED" sub="How they came, and the record in each phase."><Donut data={W.wicketKinds} title="Wickets" /><table className="data-table" style={{ marginTop: 14 }}><thead><tr><th>Phase</th><th>Overs</th><th>Runs</th><th>Wkts</th><th>Econ</th><th>Dots, %</th></tr></thead><tbody>{Object.entries(W.phase).sort().map(([k, a]) => <tr key={k}><td>{f.names[+k - 1]}</td><td>{oversStr(a.balls)}</td><td>{a.runs}</td><td>{a.wkts}</td>{tone(a.econ, (a.econ ?? 99) <= f.bowl.good, (a.econ ?? 0) >= f.bowl.bad)}<td>{a.dotPct}</td></tr>)}</tbody></table></Panel>
      <Panel title="Matchups" tier="DERIVED" sub="By batting hand, then the batters bowled to most."><table className="data-table"><thead><tr><th>Against</th><th>Overs</th><th>Runs</th><th>Wkts</th><th>Econ</th></tr></thead><tbody>{Object.entries(W.vsHand).map(([h, a]) => <tr key={h}><td>{hand(h)}s</td><td>{oversStr(a.balls)}</td><td>{a.runs}</td><td>{a.wkts}</td><td>{a.econ}</td></tr>)}</tbody></table>
        <table className="data-table" style={{ marginTop: 16 }}><thead><tr><th>Batter</th><th>Runs</th><th>Balls</th><th>Econ</th><th>Out</th></tr></thead><tbody>{W.vsBatters.slice(0, 12).map((a) => <tr key={a.name}><td>{a.name}</td><td>{a.runs}</td><td>{a.balls}</td>{tone(a.econ, (a.econ ?? 99) <= f.bowl.good, (a.econ ?? 0) >= f.bowl.bad)}<td>{a.wkts || "–"}</td></tr>)}</tbody></table></Panel>
    </>}</div>
  </>;
}
