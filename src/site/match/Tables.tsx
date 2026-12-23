import { useMemo, useState } from "react";
import { howOut, overs, score, short, type Match } from "../data";
import { A } from "../router";
import { BallDot } from "./Flood";
import { cardAt } from "./replay";

export function Scorecards({ m, pos }: { m: Match; pos: number }) {
  const live = pos < m.all.length;
  return <>{live && <p className="note" style={{ marginBottom: 26 }}>This card is as it stood at ball {pos} of {m.all.length}. Skip to the end of the replay for the full card.</p>}
    {m.I.map((I, i) => {
      const C = cardAt(m, i, pos), L = I.balls[Math.min(I.balls.length, pos - I.start) - 1]; if (!L) return null;
      const T = m.teams[I.t], ex = Object.entries(C.ex).filter((x) => x[1]), sum = ex.reduce((s, x) => s + x[1], 0), dnb = m.pl.filter((p, j) => p.t === I.t && !C.bat.some((b) => b.p === j)), last = L.i + 1 === pos && live;
      const nth = m.I.slice(0, i).filter((q) => q.t === I.t).length;
      return <section key={i} style={{ marginBottom: 52 }}>
        <h2 className="d h2" style={{ display: "flex", justifyContent: "space-between", gap: "4px 16px", alignItems: "baseline", flexWrap: "wrap" }}><span>{T.n}{I.so ? " Super Over" : m.type === "Test" ? ["", " second innings"][nth] : ""}</span><span className="nw">{score(L.tot, L.w, I.dec && !last)} <span className="mute" style={{ fontSize: ".5em" }}>{overs(L.n)} ov</span></span></h2>
        <div className="two wide"><div>
          <table className="t"><thead><tr><th scope="col">Batter</th><th scope="col">R</th><th scope="col">B</th><th scope="col">4s</th><th scope="col">6s</th><th scope="col">SR</th></tr></thead><tbody>
            {C.bat.map((b) => <tr key={b.p} className={last && !b.out ? "live" : ""}><td><A to={`/player/${m.pl[b.p].i}`}><b>{m.pl[b.p].n}</b></A><span className="how">{last && !b.out ? "batting" : howOut(m, b)}</span></td><td><b>{b.r}</b></td><td>{b.b}</td><td>{b.f}</td><td>{b.s}</td><td>{b.b ? ((b.r / b.b) * 100).toFixed(0) : "–"}</td></tr>)}
            <tr><td>Extras <span className="mute">{ex.map(([k, n]) => `${{ w: "wides", n: "no-balls", b: "byes", l: "leg byes", p: "penalty" }[k]} ${n}`).join(", ")}</span></td><td><b>{sum}</b></td><td colSpan={4} /></tr>
          </tbody></table>
          {dnb.length > 0 && !I.so && <p className="mute" style={{ marginTop: 10, fontSize: 15 }}>{last ? "Still to bat" : "Did not bat"}: {dnb.map((p) => p.n).join(", ")}</p>}
        </div><div>
          <table className="t"><thead><tr><th scope="col">Bowler</th><th scope="col">O</th><th scope="col">M</th><th scope="col">R</th><th scope="col">W</th><th scope="col">Econ</th></tr></thead><tbody>
            {C.bowl.map((b) => <tr key={b.p}><td><A to={`/player/${m.pl[b.p].i}`}><b>{m.pl[b.p].n}</b></A></td><td>{overs(b.n)}</td><td>{b.m}</td><td>{b.r}</td><td><b>{b.w}</b></td><td>{b.n ? ((b.r / b.n) * 6).toFixed(m.type === "Test" ? 2 : 1) : "–"}</td></tr>)}
          </tbody></table>
          {C.fow.length > 0 && <><h3 className="d h3" style={{ marginTop: 26 }}>Fall of wickets</h3><p style={{ fontSize: 15, lineHeight: 1.75 }}>{C.fow.map((f, j) => <span key={j}>{j ? ", " : ""}<b>{f.r}</b>–{f.w} <span className="mute">{short(m.pl[f.p].n)}, {f.at.ov}.{f.at.b}</span></span>)}</p></>}
        </div></div></section>;
    })}</>;
}

export function BallByBall({ m, seek }: { m: Match; seek: (p: number) => void }) {
  const [inn, setInn] = useState(m.I.length - 1), [f, setF] = useState<"all" | "w" | "b">("all"), [n, setN] = useState(12);
  const O = useMemo(() => { const G = new Map<number, typeof m.all>(); for (const b of m.I[inn].balls) G.set(b.ov, [...(G.get(b.ov) ?? []), b]); return [...G.entries()].reverse(); }, [m, inn]);
  const want = (b: (typeof m.all)[0]) => (f === "w" ? b.wk.length > 0 : b.four || b.six || b.wk.length > 0);
  const say = (b: (typeof m.all)[0]) => { const w = b.wk[0]; if (w) return `${m.pl[w[2]]?.n ?? "Batter"} ${w[1]}`; const e = { w: "wide", n: "no-ball", b: "byes", l: "leg byes", p: "penalty" }[b.e]; return e ? `${b.r + b.x} ${e}` : b.six ? "Six" : b.four ? "Four" : b.r ? `${b.r} run${b.r > 1 ? "s" : ""}` : "No run"; };
  const show = f === "all" ? O : O.map(([o, B]): [number, typeof B] => [o, B.filter(want)]).filter((x) => x[1].length);
  return <>
    <div style={{ display: "flex", gap: 18, flexWrap: "wrap", marginBottom: 22 }}>
      <div className="seg" role="group" aria-label="Innings">{m.I.map((q, i) => <button key={i} aria-pressed={i === inn} onClick={() => { setInn(i); setN(12); }}>{m.teams[q.t].c}{m.type === "Test" ? (m.I.slice(0, i).some((z) => z.t === q.t) ? " 2nd" : " 1st") : q.so ? " Super Over" : ""}</button>)}</div>
      <div className="seg" role="group" aria-label="Show">{([["all", "Every ball"], ["b", "Fours, sixes, wickets"], ["w", "Wickets"]] as const).map(([k, l]) => <button key={k} aria-pressed={f === k} onClick={() => { setF(k); setN(12); }}>{l}</button>)}</div>
    </div>
    {show.slice(0, n).map(([o, B]) => { const L = B.at(-1)!, r = O.find((x) => x[0] === o)![1].reduce((s, b) => s + b.r + b.x, 0); return <section key={o} style={{ borderTop: "1px solid var(--line)", padding: "16px 0", display: "grid", gridTemplateColumns: "minmax(84px, 130px) 1fr", gap: 16 }}><div><h3 className="d" style={{ fontSize: 24 }}>Over {o + 1}</h3><p className="mute" style={{ fontSize: 14.5 }}>{r} run{r === 1 ? "" : "s"}<br />{L.tot}/{L.w}</p></div><ol>{[...B].reverse().map((b) => <li key={b.i} style={{ display: "grid", gridTemplateColumns: "46px 42px 1fr", gap: 10, alignItems: "center", padding: "5px 0" }}><button className="mute" style={{ textAlign: "left", minHeight: 28 }} onClick={() => seek(b.i + 1)} aria-label={`Go to ball ${b.ov}.${b.b}`}>{b.ov}.{b.b}</button><BallDot b={b} /><span>{short(m.pl[b.bw].n)} to {short(m.pl[b.s].n)}. <span style={{ fontWeight: b.wk.length || b.four || b.six ? 680 : 400, color: b.wk.length ? "var(--wkt)" : undefined }}>{say(b)}</span></span></li>)}</ol></section>; })}
    {show.length > n && <button className="btn q" onClick={() => setN(n + 25)}>Show earlier overs</button>}
  </>;
}
