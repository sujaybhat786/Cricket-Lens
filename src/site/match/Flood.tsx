import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Kit } from "../teams";
import { kits } from "../teams";
import { day, overs, short, type Match } from "../data";
import { Face } from "../ui";
import { cardAt, type Replay, type State } from "./replay";

export const paint = ([a, b]: [Kit, Kit]) => ({ "--af": a.fill, "--ai": a.ink, "--bf": b.fill, "--bi": b.ink }) as CSSProperties;

export function Seam({ children }: { children?: ReactNode }) {
  return (
    <div className="seam" aria-hidden="true">
      <svg><defs><pattern id="stitch" width="18" height="15" patternUnits="userSpaceOnUse"><path d="M2 11 8 5M16 11 10 5" stroke="var(--stitch)" strokeWidth="2.2" strokeLinecap="round" /></pattern></defs><rect width="100%" height="100%" fill="url(#stitch)" /></svg>
      {children}
    </div>
  );
}

/** Two colour fields with identical contents; the second is clipped at the seam, so type inverts as the seam crosses it. */
export function Flood({ k, split, label, children, flash, minHeight }: { k: [Kit, Kit]; split: number; label?: ReactNode; children: ReactNode; flash?: { word: string; key: number } | null; minHeight?: string }) {
  const body = <><div className="in">{children}</div>{flash && <div className="flash d" key={flash.key}>{flash.word}</div>}</>;
  return (
    <div className={`flood ${flash ? "flashing" : ""}`} style={{ ...paint(k), ["--split" as string]: `${split}%` }}>
      <div className="side a" style={{ minHeight }}>{body}</div>
      <div className="side b" aria-hidden="true"><div style={{ minHeight, height: "100%", display: "grid" }}>{body}</div></div>
      <Seam>{label && <b>{label}</b>}</Seam>
    </div>
  );
}

export function MatchFlood({ m, s, r }: { m: Match; s: State; r: Replay }) {
  const k = kits(m.teams[0].c, m.teams[1].c), done = r.pos >= r.N, b = s.b;
  const ev = r.key.get(r.pos - 1);
  const word = r.playing && b ? (b.wk.some((w) => w[1] !== "retired hurt") ? "WICKET" : m.prob && b.six ? "SIX" : m.prob && b.four ? "FOUR" : ev && /hundred/.test(ev[2]) ? "HUNDRED" : null) : null;
  const side = (t: 0 | 1) => {
    const mine = m.I.map((q, i) => ({ q, i, x: s.tot[i] })).filter((z) => z.q.t === t && z.x && !z.q.so);
    const cur = mine.at(-1), past = mine.slice(0, -1), on = m.I[s.inn].t === t && !done;
    const fmt = (z: (typeof mine)[0], end = z.i < s.inn || done) => ({ r: z.x!.tot, w: z.x!.w === 10 ? "" : `/${z.x!.w}${z.q.dec && end ? "d" : ""}` });
    return (
      <div className={`tm ${on || (done && m.win === t) ? "on" : ""}`}>
        <span className="code d">{m.teams[t].c}</span>
        {m.type === "Test" && <span className="past d">{past.map((z) => { const f = fmt(z, true); return `${f.r}${f.w}`; }).join(" & ")}{past.length ? " &" : ""}</span>}
        <span className="big d">{cur ? <>{fmt(cur).r}<small>{fmt(cur).w}</small></> : <span style={{ opacity: .4 }}>–</span>}</span>
        <span className="ovs">{cur ? `${overs(cur.x!.n)} overs` : "yet to bat"}</span>
      </div>
    );
  };
  const lead = Math.abs(s.lead), ahead = m.teams[s.lead >= 0 ? 0 : 1].c;
  const label = done && m.win !== undefined ? null : m.prob ? `${m.teams[s.p >= 50 ? 0 : 1].c} ${Math.round(Math.max(s.p, 100 - s.p))}%` : lead ? `${ahead} +${lead}` : "Level";
  const tgt = m.I[s.inn].tg?.[0], need = tgt && b && !done ? tgt - b.tot : null, left = tgt && b ? Math.round((m.I[s.inn].tg![1] ?? 0) * 6) - b.n : 0;
  return (
    <>
      <Flood k={k} split={s.split} label={label} flash={word ? { word, key: r.pos } : null} minHeight="clamp(300px, 46vh, 520px)">
        <div className="meta"><span>{m.no}<span className="hide-s">, {m.event}</span></span><span className="r"><span className="hide-s">{m.venue}{m.venue.includes(m.city) ? "" : ", "}</span>{m.city && !m.venue.includes(m.city) ? m.city : <span className="hide-l">{m.city}</span>}</span></div>
        <div className="pair">{side(0)}{side(1)}</div>
      </Flood>
      <div className="deck" style={{ border: 0 }}><div className="wrap"><div className="call">
          <span>{done ? m.res : ev ? ev[3] : b ? `${short(m.pl[b.bw].n)} to ${short(m.pl[b.s].n)}` : ""}</span>
          <span className="rt">{done ? (m.date === m.end ? day(m.date) : `${day(m.date)} to ${day(m.end)}`) : need && need > 0 ? `Need ${need} from ${left}` : b ? `Over ${b.ov}.${b.b}` : ""}</span>
      </div></div></div>
      <p className="sr" aria-live="polite">{r.playing ? ev?.[3] ?? "" : done ? m.res : ""}</p>
    </>
  );
}

const css = (el: Element, n: string) => getComputedStyle(el).getPropertyValue(n).trim();
/** Every ball of the match on one line. Drag it to rewind. */
export function Strip({ m, r, light }: { m: Match; r: Replay; light: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const draw = () => {
      const W = c.clientWidth, H = c.clientHeight, dpr = Math.min(2, devicePixelRatio); if (!W) return;
      if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const g = c.getContext("2d")!, k = kits(m.teams[0].c, m.teams[1].c), bins = Math.min(r.N, Math.floor(W / 3)), wk = css(c, "--wkt"), ink = css(c, "--ink"), base = H - 14;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const runs = new Array(bins).fill(0), inn = new Array(bins).fill(0), w: number[] = [];
      for (const b of m.all) { const j = Math.min(bins - 1, Math.floor((b.i / r.N) * bins)); runs[j] += b.r + b.x; inn[j] = b.inn; if (b.wk.some((x) => x[1] !== "retired hurt")) w.push(((b.i + .5) / r.N) * W); }
      const top = Math.max(...runs, 4), bw = W / bins, cut = (r.pos / r.N) * W;
      runs.forEach((v, j) => { const x = j * bw; g.globalAlpha = x <= cut ? 1 : .26; g.fillStyle = k[m.I[inn[j]].t][light as "day"]; const h = 2 + (v / top) * (base - 16); g.fillRect(x, base - h, Math.max(1, bw - .8), h); });
      g.fillStyle = wk; for (const x of w) { g.globalAlpha = x <= cut + 1 ? 1 : .35; g.beginPath(); g.arc(x, base + 8, 3, 0, 7); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = ink; m.I.slice(1).forEach((q) => g.fillRect((q.start / r.N) * W - .5, 4, 1, base + 8)); g.fillRect(Math.min(W - 3, Math.max(0, cut - 1.5)), 0, 3, H);
    };
    draw(); const o = new ResizeObserver(draw); o.observe(c); return () => o.disconnect();
  }, [m, r.pos, r.N, light]);
  return <div className="strip"><canvas ref={ref} aria-hidden="true" /><input type="range" min={1} max={r.N} value={r.pos} onChange={(e) => r.seek(+e.target.value)} aria-label="Position in the match, by ball" aria-valuetext={`Ball ${r.pos} of ${r.N}`} /></div>;
}

export function BallDot({ b }: { b: import("../data").Ball }) {
  const k = b.wk.some((w) => w[1] !== "retired hurt"), ex = b.e !== "." ? (b.e === "w" ? "wd" : b.e === "n" ? "nb" : b.e === "b" ? "b" : b.e === "l" ? "lb" : "p") : "";
  const n = b.r + b.x, t = k ? "W" : ex ? (n > 1 || ex === "b" || ex === "lb" ? `${n}${ex}` : ex) : n ? String(n) : "0";
  return <span className={`bl ${k ? "k" : b.six ? "x" : b.four ? "f" : n ? "" : "o"}`}>{t}</span>;
}

export function Deck({ m, s, r, light }: { m: Match; s: State; r: Replay; light: string }) {
  const b = s.b!, C = cardAt(m, s.inn, r.pos), I = m.I[s.inn], P = (p: number) => C.bat.find((x) => x.p === p), over = I.balls.filter((x) => x.ov === b.ov && x.i <= b.i), q = C.bowl.find((x) => x.p === b.bw)!;
  const Batter = ({ p, on }: { p: number; on: boolean }) => { const z = P(p); return <div className="ply"><Face p={m.pl[p]} /><div><b>{short(m.pl[p].n)}{on ? " *" : ""}</b><span><b className="num d" style={{ display: "inline", color: "var(--ink)" }}>{z?.r ?? 0}</b> ({z?.b ?? 0}){z?.out && z.out[1] !== "retired hurt" ? " out" : ""}</span></div></div>; };
  return (
    <div className="deck">
      <div className="wrap">
        <div className="ctl">
          <button className="btn" onClick={r.toggle}><svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">{r.playing ? <path d="M2 1h3.6v12H2zM8.4 1H12v12H8.4z" /> : <path d="M2 .8 13 7 2 13.2z" />}</svg>{r.playing ? "Pause" : r.pos >= r.N || r.intro ? "Watch it back" : "Play on"}</button>
          <div className="seg" role="group" aria-label="Replay speed">{[.5, 1, 3].map((x) => <button key={x} aria-pressed={r.speed === x} onClick={() => r.setSpeed(x)}>{x === .5 ? "½" : x}×</button>)}</div>
          {r.pos < r.N && !r.intro && <button className="btn q" onClick={() => r.seek(r.N)}>Skip to the end</button>}
          <span className="mute hide-s" style={{ marginLeft: "auto", fontSize: 14 }}>Replay from ball-by-ball records. Drag the strip to any ball.</span>
        </div>
        <Strip m={m} r={r} light={light} />
        <div className="crease">
          <Batter p={b.s} on /><Batter p={b.ns} on={false} />
          <div className="ply"><Face p={m.pl[b.bw]} /><div><b>{short(m.pl[b.bw].n)}</b><span><b className="num d" style={{ display: "inline", color: "var(--ink)" }}>{q.w}/{q.r}</b> ({overs(q.n)} ov)</span></div></div>
          <div className="now"><div className="mute">Over {b.ov + 1}, stand of {C.stand.r}<span className="hide-s">, {(b.tot / Math.max(b.n, 1) * 6).toFixed(2)} an over</span></div><div className="balls">{over.map((x) => <BallDot key={x.i} b={x} />)}</div></div>
        </div>
      </div>
    </div>
  );
}
