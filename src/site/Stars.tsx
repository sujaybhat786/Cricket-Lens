import { useEffect, useRef, useState } from "react";
import { day, get, useData, type PlayerDoc } from "./data";
import { A } from "./router";
import { codeOf } from "./teams";
import { Flag } from "./match/Flag";
import { Head } from "./pages/parts";
import { FMT } from "../data/format";
import { toPlayer, type Dossier } from "../data/adapt";
import { Lab } from "../labs/Lab";
import { batterNotes, batterRadar, bowlerNote, bowlerRadar } from "../labs/skills";
import { describe } from "../labs/PlayerLab";
import { Radar } from "../viz/SmallCharts";

/** Who opens the Player Lab on the home page, and the format that shows them best. Everything they show is read from the records, so it stays up to date. */
const CAST: [id: string, name: string, fmt: "Test" | "ODI" | "T20", g?: "f"][] = [
  ["ba607b88", "Virat Kohli", "ODI"], ["462411b3", "Jasprit Bumrah", "Test"], ["a343262c", "Joe Root", "Test"], ["12b610c2", "Travis Head", "ODI"], ["740742ef", "Rohit Sharma", "ODI"], ["ded9240e", "Pat Cummins", "Test"], ["4ae1755b", "Harry Brook", "Test"],
  ["5d2eda89", "Smriti Mandhana", "ODI", "f"], ["30a45b23", "Steve Smith", "Test"], ["e62dd25d", "Kagiso Rabada", "Test"], ["be150fc8", "Ellyse Perry", "ODI", "f"], ["8a75e999", "Babar Azam", "ODI"], ["b4b99816", "Shubman Gill", "ODI"], ["3fb19989", "Mitchell Starc", "Test"],
  ["6c19c6e5", "Yashasvi Jaiswal", "Test"], ["919a3be2", "Rishabh Pant", "Test"], ["271f83cd", "Suryakumar Yadav", "T20"], ["45a7e761", "Shaheen Afridi", "ODI"], ["53cd8da6", "Harmanpreet Kaur", "ODI", "f"], ["8ee36b18", "Pathum Nissanka", "ODI"]];
/** A new order on every visit, and never the same opener twice running. */
function deal() {
  const L = [...CAST]; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  try { if (localStorage.getItem("star") === L[0][0]) L.push(L.shift()!); localStorage.setItem("star", L[0][0]); } catch { /* storage is off */ }
  return L;
}
const STAY = 9;
const d1 = (n: number, d: number, x = 1) => (d ? (n / d).toFixed(x) : "–"), num = (n: number) => n.toLocaleString("en-GB");

export default function Stars() {
  const [L] = useState(deal), [i, set] = useState(0), [hold, setHold] = useState(false), [stop, setStop] = useState(false), [seen, setSeen] = useState(false), box = useRef<HTMLElement>(null), names = useRef<HTMLDivElement>(null), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => { const o = new IntersectionObserver((e) => setSeen(e.at(-1)!.isIntersecting), { threshold: .3 }); o.observe(box.current!); return () => o.disconnect(); }, []);
  useEffect(() => { const next = L[(i + 1) % L.length][0], t = setTimeout(() => { void get(`p/${next}.json`).catch(() => {}); void get(`l/${next}.json`).catch(() => {}); }, 1500); const n = names.current, b = n?.children[i] as HTMLElement | undefined; if (n && b) n.scrollTo({ left: b.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2, behavior: calm ? "auto" : "smooth" }); return () => clearTimeout(t); }, [i, calm, L]);
  const auto = !calm && !stop, run = auto && !hold && seen;
  return <Lab f={FMT.ODI} k="home"><section className="stars" ref={box} aria-label="Player Lab" onPointerEnter={(e) => e.pointerType === "mouse" && setHold(true)} onPointerLeave={() => setHold(false)} onFocus={(e) => e.target.matches(":focus-visible") && setHold(true)} onBlur={() => setHold(false)}>
    <div className="wrap"><Head t="Player Lab" to="/players" more="Any player" /></div>
    <Star key={L[i][0]} cast={L[i]} />
    <div className="wrap starbar">{!calm && <button className="ico" onClick={() => setStop(!stop)} aria-label={stop ? "Play the player tour" : "Pause the player tour"}><svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true">{stop ? <path d="M6 4l10 6-10 6z" /> : <path d="M5 4h3.500v12H5zM11.500 4H15v12h-3.500z" />}</svg></button>}
      <div className="starnames" ref={names} role="group" aria-label="Players">{L.map(([id, n], k) => <button key={id} aria-pressed={k === i} onClick={() => { set(k); setStop(true); }}><b>{n.split(" ")[0]}</b> {n.split(" ").slice(1).join(" ")}{k === i && auto && <i key={i} style={{ animationDuration: `${STAY}s`, animationPlayState: run ? "running" : "paused" }} onAnimationEnd={() => set((i + 1) % L.length)} />}</button>)}</div></div>
  </section></Lab>;
}

function Star({ cast: [id, name, fmt, g] }: { cast: (typeof CAST)[0] }) {
  const p = useData<PlayerDoc>(`p/${id}.json`).data, l = useData<Dossier>(`l/${id}.json`).data, f = FMT[fmt], q = l?.f[fmt] ? toPlayer(l, f) : null, W = name.split(" "), r = p?.rec[fmt === "T20" ? "T20I" : fmt];
  const ball = !!r && r.bb > r.b * 1.2, form = p?.form[ball ? "bowl" : "bat"].slice(0, 10).reverse() ?? [], top = Math.max(ball ? 4 : 60, ...form.map((x) => +x[2])), duel = p?.duels[ball ? "bowl" : "bat"].find((x) => x[0] === (fmt === "T20" ? "T20I" : fmt)), notes = q && !ball ? batterNotes(q, f) : null;
  const N: [string, string][] = !r ? [] : ball ? [[num(r.w), "wickets"], [d1(r.br, r.w), "average"], [d1(r.br * 6, r.bb, 2), "runs an over"], [`${r.best[0]}/${r.best[1]}`, "best bowling"]] : [[num(r.r), "runs"], [d1(r.r, r.o), "average"], [d1(r.r * 100, r.b), "strike rate"], [String(r["100"]), r["100"] === 1 ? "hundred" : "hundreds"]];
  const axes = q ? (ball ? bowlerRadar(q, f) : batterRadar(q, f)) : null, n = q ? (ball ? q.bowling.overall.balls : q.batting.overall.balls) : 0, line = q ? (ball ? bowlerNote(q, f) : notes?.good ?? notes?.bad) : null;
  return <div className="star">{p && <Flag code={codeOf(p.team)} />}<div className="wrap">
    <div className="who"><p>{p ? `${p.team}, ${describe(p).toLowerCase()}` : " "}</p><h3 className={`d ${name.length - W[0].length > 8 ? "long" : ""}`}><small>{W[0]}</small>{W.slice(1).join(" ")}</h3><p className="tag">{fmt === "T20" ? "T20 internationals" : fmt === "Test" ? "Tests" : "ODIs"}{r && `, ${r.m} matches in our records`}</p><div className="acts"><A className="btn" to={`/players#${id}${g ? "-f" : ""}`}>Open in Player Lab</A><A className="btn q" to={`/player/${id}`}>Full record</A></div></div>
    <div className="nums">{N.map(([n, t], k) => <div key={t} style={{ animationDelay: `${.12 + k * .07}s` }}><b className="d">{n}</b><span>{t}</span></div>)}</div>
    <div className="web">{axes && <><Radar axes={axes} name={name} /><p>Shape from the last {num(n)} balls {ball ? "bowled" : "faced"}</p></>}</div>
    <div className="lastten"><h4>Last {form.length || 10} {ball ? "spells" : "innings"}, all formats</h4><div>{form.map((x, k) => <span key={k} title={`${x[5]} v ${x[6]}, ${day(x[0])}`}><b>{ball ? `${x[2]}/${x[3]}` : `${x[2]}${x[4] ? "*" : ""}`}</b><i style={{ height: 5 + (+x[2] / top) * 62, animationDelay: `${.2 + k * .04}s` }} /><small>{x[6]}</small></span>)}</div></div>
    <div className="notes">{line && <p><b>{ball ? "At their best" : "Strength"}, last {num(n)} balls</b>{line}</p>}{duel && <p><b>Biggest duel</b>{duel[1].n}: {duel[2]} runs off {duel[3]} balls, {duel[4] ? `out ${duel[4] === 1 ? "once" : `${duel[4]} times`}` : "never out"}.</p>}</div>
  </div></div>;
}
