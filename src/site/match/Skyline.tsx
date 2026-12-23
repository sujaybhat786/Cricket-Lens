import { useEffect, useMemo, useRef, useState } from "react";
import { kits } from "../teams";
import { short, type Match } from "../data";

interface Over { inn: number; ov: number; r: number; w: number; t: 0 | 1; end: number; bw: number }
/** The match as a stadium: one tower per over, set round the boundary, one ring per innings. Drawn on a 2D canvas with its own small camera. */
export function Skyline({ m, pos, light, seek }: { m: Match; pos: number; light: string; seek: (p: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), cam = useRef({ yaw: -.6, v: 0, drag: false, t0: 0 }), posRef = useRef(pos), hov = useRef<Over | null>(null), hits = useRef<{ x: number; y: number; h: number; w: number; o: Over }[]>([]);
  const [cap, setCap] = useState<Over | null>(null);
  posRef.current = pos;
  const overs = useMemo(() => {
    const out: Over[] = [];
    m.I.forEach((q, inn) => { if (!q.so) for (const b of q.balls) { let o = out.at(-1); if (!o || o.inn !== inn || o.ov !== b.ov) out.push((o = { inn, ov: b.ov, r: 0, w: 0, t: q.t, end: 0, bw: b.bw })); o.r += b.r + b.x; o.w += b.wk.filter((w) => w[1] !== "retired hurt").length; o.end = b.i + 1; } });
    return out;
  }, [m]);

  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!, k = kits(m.teams[0].c, m.teams[1].c), st = getComputedStyle(c), V = (n: string) => st.getPropertyValue(n).trim();
    const T = { turf: V("--turf"), turf2: V("--turf2"), ink: V("--ink"), wk: V("--wkt"), sunk: V("--sunk"), mute: V("--mute") };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, rings = Math.max(...overs.map((o) => o.inn)) + 1, top = Math.max(...overs.map((o) => o.r), 12);
    const per = Array.from({ length: rings }, (_, i) => Math.max(m.type === "Test" ? 60 : 0, ...overs.filter((o) => o.inn === i).map((o) => o.ov + 1), m.type === "ODI" ? 50 : m.type === "Test" ? 0 : 20));
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), shade = (h: string, f: number) => `rgb(${rgb(h).map((x) => Math.round(f > 1 ? x + (255 - x) * (f - 1) : x * f)).join()})`;
    const col = [k[0][light as "day"], k[1][light as "day"]], pal = col.map((h) => [shade(h, .58), shade(h, .8), shade(h, 1), shade(h, 1.28)]);
    let id = 0, on = false, born = 0, last = 0;
    const frame = (t: number) => {
      if (!on) return; born ||= t; const dt = Math.min(50, t - (last || t)); last = t;
      const W = c.clientWidth, H = c.clientHeight, dpr = Math.min(2, devicePixelRatio); if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
      const C = cam.current; if (!C.drag) { C.yaw += (still ? 0 : .00009 * dt) + C.v; C.v *= .94; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const cy = Math.cos(C.yaw), sy = Math.sin(C.yaw), pt = .56, cp = Math.cos(pt), sp = Math.sin(pt), F = Math.min(W * .98, H * 1.6), D = 3.6;
      const P = (x: number, y: number, z: number): [number, number, number] => { const X = x * cy - y * sy, Y = x * sy + y * cy, d = D + Y * cp - z * sp, u = -Y * sp - z * cp; return [W / 2 + (X / d) * F, H * .54 + (u / d) * F, d]; };
      const disc = (r: number, f: string) => { g.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * 6.2832, q = P(Math.cos(a) * r, Math.sin(a) * r, 0); g.lineTo(q[0], q[1]); } g.fillStyle = f; g.fill(); };
      disc(1.24, T.turf); for (let i = 5; i > 0; i--) disc(i * .235, i % 2 ? T.turf2 : T.turf);
      g.fillStyle = light === "day" ? "#e2cf9e" : "#c9b27c"; g.beginPath(); for (const [x, y] of [[-.03, -.17], [.03, -.17], [.03, .17], [-.03, .17]]) { const q = P(x, y, .001); g.lineTo(q[0], q[1]); } g.fill();
      const grow = still ? 1 : Math.min(1, (t - born) / 1500), draw: [number, () => void][] = [], hit: typeof hits.current = [];
      for (const o of overs) {
        const R = 1.12 - o.inn * (rings > 2 ? .19 : .25), n = per[o.inn], a = (o.ov / n) * 5.95 - 1.42, wd = Math.min(.062, (2.45 * R) / n), dp = rings > 2 ? .062 : .08, live = o.end <= posRef.current || posRef.current >= m.all.length, e = Math.max(0, Math.min(1, grow * 1.8 - (o.ov / n) * .8)), h = (.012 + (o.r / top) * .62) * (1 - (1 - e) ** 3), ca = Math.cos(a), sa = Math.sin(a);
        const cor = [[-wd, -dp / 2], [wd, -dp / 2], [wd, dp / 2], [-wd, dp / 2]].map(([u, w]) => [ca * (R + w) - sa * u, sa * (R + w) + ca * u]);
        const B = cor.map(([x, y]) => P(x, y, 0)), U = cor.map(([x, y]) => P(x, y, h)), mid = P(ca * R, sa * R, 0), tp = P(ca * R, sa * R, h);
        hit.push({ x: tp[0], y: tp[1], h: mid[1] - tp[1], w: Math.max(6, Math.abs(B[1][0] - B[0][0])), o });
        draw.push([mid[2], () => {
          const p = pal[o.t], hot = hov.current === o; g.globalAlpha = live ? 1 : .16;
          [0, 1, 2, 3].map((i) => [i, (i + 1) % 4, (B[i][2] + B[(i + 1) % 4][2]) / 2] as const).sort((x, y) => y[2] - x[2]).slice(2).forEach(([i, j]) => { g.beginPath(); g.moveTo(B[i][0], B[i][1]); g.lineTo(B[j][0], B[j][1]); g.lineTo(U[j][0], U[j][1]); g.lineTo(U[i][0], U[i][1]); g.fillStyle = hot ? T.ink : p[i % 2 ? 0 : 1]; g.fill(); });
          g.beginPath(); U.forEach((q) => g.lineTo(q[0], q[1])); g.fillStyle = hot ? T.ink : p[3]; g.fill();
          if (o.w && live && e > .9) { const q = P(ca * R, sa * R, h + .24); const L = g.createLinearGradient(tp[0], tp[1], q[0], q[1]); L.addColorStop(0, T.wk); L.addColorStop(1, T.wk + "00"); g.strokeStyle = L; g.lineWidth = 3; g.beginPath(); g.moveTo(tp[0], tp[1]); g.lineTo(q[0], q[1]); g.stroke(); g.fillStyle = T.wk; for (let i = 0; i < o.w; i++) { g.beginPath(); g.arc(tp[0], tp[1] - i * 10, Math.max(3, 12 / tp[2]), 0, 7); g.fill(); } }
          g.globalAlpha = 1;
        }]);
      }
      draw.sort((x, y) => y[0] - x[0]).forEach((d) => d[1]()); hits.current = hit;
      id = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([x]) => { if (x.isIntersecting && !on) { on = true; last = 0; id = requestAnimationFrame(frame); } else if (!x.isIntersecting) { on = false; cancelAnimationFrame(id); } }, { threshold: .05 });
    io.observe(c); return () => { on = false; io.disconnect(); cancelAnimationFrame(id); };
  }, [m, overs, light]);

  const find = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best: Over | null = null, bd = 18; for (const h of hits.current) { const dx = Math.abs(h.x - x), dy = y < h.y ? h.y - y : y > h.y + h.h ? y - h.y - h.h : 0, d = dx + dy * 1.4; if (d < Math.max(bd, 0) && dx < h.w + 6) { bd = d; best = h.o; } } return best; };
  const moved = useRef(0);
  return (
    <div className="sky" onPointerDown={(e) => { cam.current.drag = true; moved.current = 0; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const C = cam.current; if (C.drag) { moved.current += Math.abs(e.movementX); C.yaw -= e.movementX * .006; C.v = -e.movementX * .0011; } else { const o = find(e); if (o !== hov.current) { hov.current = o; setCap(o); } } }}
      onPointerUp={(e) => { cam.current.drag = false; if (moved.current < 5) { const o = find(e); hov.current = o; setCap(o); if (o && e.pointerType === "mouse") seek(o.end); } }} onPointerLeave={() => { hov.current = null; setCap(null); }}>
      <canvas ref={ref} role="img" aria-label={`${overs.length} overs drawn as towers round the ground. The table below has the same numbers.`} />
      <div className="cap">{cap ? <><b>{m.teams[cap.t].c}, over {cap.ov + 1}.</b> {cap.r} run{cap.r === 1 ? "" : "s"}{cap.w ? `, ${cap.w} wicket${cap.w > 1 ? "s" : ""}` : ""}. {short(m.pl[cap.bw].n)} bowling.</> : <span className="mute">Each tower is an over, as tall as the runs scored. Red marks a wicket. Drag to walk round.</span>}</div>
    </div>
  );
}
