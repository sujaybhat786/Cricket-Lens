import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Delivery } from "../../data/types";
import { useTip } from "../../components/Tooltip";
import { C, describeBall } from "../../viz/common";

export type Seen = { d: Delivery; j: number };
type G = CanvasRenderingContext2D;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches, clamp = (v: number) => Math.max(0, Math.min(1, v));
const back = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // settles with a small overshoot
const END = 1.3; // the clock runs past 1 so the last ball's ring can finish

/** A canvas that plays itself in once it is on screen, then redraws whenever its data changes. `say` hears the clock. */
function usePlay(draw: (g: G, w: number, h: number, q: number) => void, ms: number, delay: number, intro: boolean, say?: (q: number, cv: HTMLCanvasElement) => void) {
  const ref = useRef<HTMLCanvasElement>(null), once = useRef(false), S = useRef({ q: intro ? 0 : END, draw, say }); S.current.draw = draw; S.current.say = say;
  const paint = useRef(() => {
    const cv = ref.current; if (!cv) return; const r = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth || r.width, h = cv.clientHeight || r.height;
    if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
    const g = cv.getContext("2d")!; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); S.current.draw(g, w, h, S.current.q);
  });
  useLayoutEffect(() => { paint.current(); });
  useEffect(() => { const o = new ResizeObserver(() => paint.current()); o.observe(ref.current!); return () => o.disconnect(); }, []);
  useEffect(() => {
    const cv = ref.current!, done = () => { S.current.q = END; paint.current(); S.current.say?.(END, cv); };
    if (!intro || once.current || still()) { once.current = true; done(); return; }
    let id = 0, t0 = 0, safe = 0; S.current.q = 0; paint.current(); S.current.say?.(0, cv);
    const step = (t: number) => { once.current = true; t0 ||= t + delay; const q = Math.max(0, (t - t0) / ms); if (q >= END) return done(); S.current.q = q; paint.current(); S.current.say?.(q, cv); id = requestAnimationFrame(step); };
    const io = new IntersectionObserver((e) => { if (!e.some((x) => x.isIntersecting)) return; io.disconnect(); id = requestAnimationFrame(step); safe = window.setTimeout(() => { cancelAnimationFrame(id); done(); }, delay + ms * END + 900); }, { threshold: .2 });
    io.observe(cv); return () => { io.disconnect(); cancelAnimationFrame(id); clearTimeout(safe); done(); };
  }, [intro, ms, delay]);
  return [ref, paint] as const;
}

/** When the player was involved, on the innings' own clock. */
function track(g: G, w: number, h: number, n: number, seg: [number, number][], color: string, q: number) {
  g.fillStyle = "rgba(160,255,210,.1)"; g.beginPath(); g.roundRect(0, h - 3, w, 3, 1.5); g.fill();
  g.fillStyle = color; g.globalAlpha = .85; for (const [a, b] of seg) { const x = (a / n) * w; g.beginPath(); g.roundRect(x, h - 3, Math.max(3, ((b - a) / n) * w * Math.min(1, q)), 3, 1.5); g.fill(); } g.globalAlpha = 1;
}
function ring(g: G, x: number, y: number, r: number, c: string, age: number) {
  if (age < 1) { g.globalAlpha = (1 - age) * .9; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + age * 15, 0, 7); g.stroke(); g.globalAlpha = 1; }
  g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 8; g.beginPath(); g.arc(x, y, Math.max(.1, r * back(clamp(age * 2.2))), 0, 7); g.fill(); g.shadowBlur = 0;
}
const near = (e: React.PointerEvent, n: number, len: number) => { const r = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(len - 1, Math.floor(((e.clientX - r.left - 4) / (r.width - 16)) * n))); };
const put = (cv: HTMLElement, k: string, v: number) => { const t = cv.closest("tr")?.querySelector(`[data-${k}]`)?.firstChild; if (t) t.nodeValue = String(v); };

interface BatProps { L: Seen[]; faced: number; top: number; n: number; from: number; to: number; color: string; out: boolean; intro: boolean; i: number; label: string }
/** A batter's whole innings across the full row: it climbs with the score, on its own scale, with thirty runs as the least. */
export const BatGraph = memo(function BatGraph({ L, faced, top, n, from, to, color, out, intro, i, label }: BatProps) {
  const { show, hide } = useTip(), B = L.filter((z) => z.d.ek !== "wides"), hot = useRef(-1), cum: number[] = []; let t = 0; for (const z of B) cum.push((t += z.d.rb));
  const N = Math.max(1, faced, B.length), at = (q: number) => Math.min(B.length, q * B.length);
  const [ref, paint] = usePlay((g, w, h, q) => {
    const base = h - 10, X = (k: number) => 4 + (k / N) * (w - 16), Y = (r: number) => base - (r / top) * (base - 13), m = at(q), full = Math.floor(m), slot = (w - 16) / N, life = Math.max(1.5, B.length * .13);
    track(g, w, h, n, [[from, to]], color, q); if (!B.length) return;
    const P: [number, number][] = [[X(0), base]]; for (let k = 0; k < full; k++) P.push([X(k + 1), Y(cum[k])]); if (full < B.length) { const a = full ? cum[full - 1] : 0; P.push([X(m), Y(a + (cum[full] - a) * (m - full))]); }
    const [hx, hy] = P[P.length - 1];
    const fill = g.createLinearGradient(0, Y(cum[cum.length - 1]), 0, base); fill.addColorStop(0, color + "66"); fill.addColorStop(1, color + "08");
    g.beginPath(); P.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineTo(hx, base); g.closePath(); g.fillStyle = fill; g.fill();
    for (let k = 0; k < full; k++) { const d = B[k].d; if (d.bd) continue; const c = X(k + .5), s = d.rb ? 5 + d.rb * 3 : 2; g.fillStyle = d.rb ? "rgba(214,232,223,.7)" : "rgba(160,190,175,.3)"; g.fillRect(c - Math.min(2, slot * .3), base - s, Math.min(4, Math.max(1, slot * .6)), s); }
    for (let k = 0; k < full; k++) { const d = B[k].d; if (!d.bd) continue; const c = d.bd === 6 ? C.six : C.four, x = X(k + 1), y = Y(cum[k]), z = g.createLinearGradient(0, y, 0, base); z.addColorStop(0, c); z.addColorStop(1, c + "10"); g.fillStyle = z; g.fillRect(x - 1, y, 2, base - y); }
    g.beginPath(); P.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = color; g.lineWidth = 2.2; g.lineJoin = "round"; g.shadowColor = color; g.shadowBlur = 9; g.stroke(); g.shadowBlur = 0;
    for (let k = 0; k < full; k++) { const d = B[k].d; if (d.bd) ring(g, X(k + 1), Y(cum[k]), d.bd === 6 ? 4.2 : 3, d.bd === 6 ? C.six : C.four, clamp((q * B.length - k - 1) / life)); }
    g.font = "700 12px 'Archivo Variable', sans-serif"; g.textAlign = "center";
    for (let M = 50; M <= (cum[full - 1] ?? 0); M += 50) { const k = cum.findIndex((v) => v >= M), x = Math.max(14, Math.min(w - 28, X(k + 1) - 13)), a = clamp((q * B.length - k - 1) / life); g.globalAlpha = a; g.fillStyle = C.gold; g.fillText(String(M), x, Math.max(11, Y(cum[k]) - 6)); g.globalAlpha = 1; }
    if (m < B.length) { g.fillStyle = "#fff"; g.shadowColor = color; g.shadowBlur = 18; g.beginPath(); g.arc(hx, hy, 4, 0, 7); g.fill(); g.shadowBlur = 0; }
    else if (out) { const a = clamp((q - 1) / .28); g.fillStyle = C.wkt; g.globalAlpha = .55; g.fillRect(hx - 1, base - (base - 4) * back(clamp(a * 1.8)), 2, (base - 4) * back(clamp(a * 1.8))); g.globalAlpha = 1; ring(g, hx, hy, 4.6, C.wkt, a); }
    else { g.strokeStyle = "#f2fff8"; g.lineWidth = 2; g.fillStyle = C.bg; g.beginPath(); g.arc(hx, hy, 4.4, 0, 7); g.fill(); g.stroke(); }
    if (hot.current >= 0 && cum[hot.current] != null) { const x = X(hot.current + 1), y = Y(cum[hot.current]); g.fillStyle = "rgba(242,255,248,.55)"; g.fillRect(x - .5, 4, 1, base - 4); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  }, 700 + Math.min(1300, B.length * 13), (i % 7) * 120, intro, (q, cv) => { const k = Math.floor(at(q)); put(cv, "r", k ? cum[k - 1] : 0); put(cv, "b", k); });
  const hover = (k: number) => { if (hot.current !== k) { hot.current = k; paint.current(); } };
  return <canvas ref={ref} className="gr" role="img" aria-label={label} onPointerLeave={() => { hover(-1); hide(); }} onPointerMove={(e) => { if (!B.length) return; const k = near(e, N, B.length), d = B[k].d; hover(k); show(e.clientX, e.clientY, <div><div className="tt-head">{cum[k]} off {k + 1}</div>{d.ov}.{d.b}: {describeBall(d)}</div>); }} />;
}, (a, b) => a.L.length === b.L.length && a.to === b.to && a.out === b.out && a.intro === b.intro && a.label === b.label && a.top === b.top && a.n === b.n);

interface BowlProps { L: Seen[]; sent: number; n: number; color: string; wk: Set<number>; intro: boolean; i: number; label: string }
/** A bowler's balls end to end across the full row, over by over. */
export const BowlGraph = memo(function BowlGraph({ L, sent, n, color, wk, intro, i, label }: BowlProps) {
  const { show, hide } = useTip(), hot = useRef(-1), N = Math.max(1, sent, L.length);
  const seg: [number, number][] = [], ov: { a: number; b: number; r: number }[] = [];
  L.forEach((z, k) => { const s = seg.at(-1); if (s && z.j - s[1] <= 7) s[1] = z.j + 1; else seg.push([z.j, z.j + 1]); const o = ov.at(-1); if (o && L[k - 1].d.ov === z.d.ov) { o.b = k + 1; o.r += z.d.conc; } else ov.push({ a: k, b: k + 1, r: z.d.conc }); });
  const [ref, paint] = usePlay((g, w, h, q) => {
    const base = h - 10, X = (k: number) => 4 + (k / N) * (w - 16), slot = (w - 16) / N, bar = Math.max(1, Math.min(16, slot * .66)), life = Math.max(2, L.length * .16), m = q * L.length;
    track(g, w, h, n, seg, color, q);
    g.font = "500 11px 'Archivo Variable', sans-serif"; g.textAlign = "center";
    ov.forEach((o, k) => { const x = X(o.a), W = X(o.b) - x, a = clamp((m - o.b) / life + .4); if (m < o.a) return; g.globalAlpha = a; g.fillStyle = k % 2 ? "rgba(77,163,255,.035)" : "rgba(77,163,255,.09)"; g.beginPath(); g.roundRect(x + .5, 2, Math.max(1, W - 1), base - 2, 4); g.fill(); if (W > 21) { g.fillStyle = "#9fb5aa"; g.fillText(String(o.r), x + W / 2, 13); } g.globalAlpha = 1; });
    L.forEach(({ d, j }, k) => { if (m < k) return; const a = clamp((m - k) / life), c = X(k + .5), out = wk.has(j), H = out ? base - 24 : d.conc ? 6 + Math.min(6, d.conc) * ((base - 26) / 6) : 3, s = Math.max(.5, H * back(a)); g.fillStyle = out ? C.wkt : d.bd === 6 ? C.six : d.bd === 4 ? C.four : d.conc ? C.run : "#3f5047"; g.beginPath(); g.roundRect(c - bar / 2, base - s, bar, s, Math.min(3, bar / 2)); g.fill(); if (out) ring(g, c, base - s, Math.min(5, Math.max(3.4, bar / 2)), C.wkt, a); });
    if (hot.current >= 0) { const x = X(hot.current + .5); g.fillStyle = "rgba(242,255,248,.16)"; g.fillRect(x - Math.max(2, slot / 2), 2, Math.max(4, slot), base - 2); }
  }, 700 + Math.min(1100, L.length * 11), (i % 7) * 120, intro, undefined);
  const hover = (k: number) => { if (hot.current !== k) { hot.current = k; paint.current(); } };
  return <canvas ref={ref} className="gr" role="img" aria-label={label} onPointerLeave={() => { hover(-1); hide(); }} onPointerMove={(e) => { if (!L.length) return; const k = near(e, N, L.length), d = L[k].d; hover(k); show(e.clientX, e.clientY, <div><div className="tt-head">{d.ov}.{d.b}, {d.cr}/{d.cw}</div>{describeBall(d)}</div>); }} />;
}, (a, b) => a.L.length === b.L.length && a.intro === b.intro && a.label === b.label && a.n === b.n && a.wk.size === b.wk.size);

/** The innings total, running up from nought. */
export function Total({ r, w, text, intro }: { r: number; w: number; text: string; intro: boolean }) {
  const [q, set] = useState(intro && !still() ? 0 : 1), once = useRef(false);
  useEffect(() => { if (!intro || once.current || still()) { once.current = true; set(1); return; } let id = 0, t0 = 0; const step = (t: number) => { once.current = true; t0 ||= t; const k = Math.min(1, (t - t0) / 1700); set(k); if (k < 1) id = requestAnimationFrame(step); }; id = requestAnimationFrame(step); const s = setTimeout(() => set(1), 2600); return () => { cancelAnimationFrame(id); clearTimeout(s); }; }, [intro]);
  const e = 1 - (1 - q) ** 3; return <><span aria-hidden="true">{q >= 1 ? text : `${Math.round(r * e)}${w ? `/${Math.floor(w * e)}` : ""}`}</span><span className="sr">{text}</span></>;
}
