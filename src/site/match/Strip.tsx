import { useEffect, useRef } from "react";
import type { Ball, Match } from "../data";
import { C, TEAM } from "../../viz/common";
import type { Replay } from "./replay";

/** Every ball of the match on one line. Drag it to rewind. */
export function Strip({ m, r }: { m: Match; r: Replay }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const draw = () => {
      const W = c.clientWidth, H = c.clientHeight, q = Math.min(2, devicePixelRatio); if (!W) return; if (c.width !== Math.round(W * q)) { c.width = Math.round(W * q); c.height = Math.round(H * q); }
      const g = c.getContext("2d")!, bins = Math.min(r.N, Math.floor(W / 4)), base = H - 14, runs = new Array(bins).fill(0), inn = new Array(bins).fill(0), w: number[] = []; g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H);
      for (const b of m.all) { const j = Math.min(bins - 1, Math.floor((b.i / r.N) * bins)); runs[j] += b.r + b.x; inn[j] = b.inn; if (b.wk.some((x) => x[1] !== "retired hurt")) w.push(((b.i + .5) / r.N) * W); }
      const top = Math.max(...runs, 4), bw = W / bins, cut = (r.pos / r.N) * W;
      runs.forEach((v, j) => { const x = j * bw, h = 2 + (v / top) * (base - 12); g.globalAlpha = x <= cut ? 1 : .22; g.fillStyle = TEAM[m.I[inn[j]].t]; g.fillRect(x, base - h, Math.max(1, bw - 1.2), h); });
      g.fillStyle = C.wkt; for (const x of w) { g.globalAlpha = x <= cut + 1 ? 1 : .35; g.beginPath(); g.arc(x, base + 8, 3, 0, 7); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = "#6d7d74"; m.I.slice(1).forEach((z) => g.fillRect((z.start / r.N) * W - .5, 4, 1, base + 8)); g.fillStyle = C.ink; g.fillRect(Math.min(W - 3, Math.max(0, cut - 1.5)), 0, 3, H);
    };
    draw(); const o = new ResizeObserver(draw); o.observe(c); return () => o.disconnect();
  }, [m, r.pos, r.N]);
  return <div className="strip"><canvas ref={ref} aria-hidden="true" /><input type="range" min={1} max={r.N} value={r.pos} onChange={(e) => r.seek(+e.target.value)} aria-label="Position in the match, by ball" aria-valuetext={`Ball ${r.pos} of ${r.N}`} /></div>;
}
export function BallDot({ b }: { b: Ball }) {
  const k = b.wk.some((w) => w[1] !== "retired hurt"), ex = b.e === "." ? "" : { w: "wd", n: "nb", b: "b", l: "lb", p: "p" }[b.e]!, n = b.r + b.x;
  return <span className={`bl ${k ? "k" : b.six ? "x" : b.four ? "f" : n ? "" : "o"}`}>{k ? "W" : ex ? (n > 1 || ex === "b" || ex === "lb" ? `${n}${ex}` : ex) : n}</span>;
}
