import { useEffect, useRef } from "react";
import { FLAGS, RATIO, kit } from "../teams";

type Cloth = { c: HTMLCanvasElement; r: number };
const cache = new Map<string, Promise<Cloth>>();
/** The cloth: a national flag, or plain team colours for sides without one. Rasterised once per shape. */
function cloth(code: string, wide: boolean) {
  const id = code + wide; let p = cache.get(id);
  if (!p) cache.set(id, (p = new Promise((ok) => {
    const real = wide && RATIO[code], r = real || (wide && !FLAGS.has(code) ? 1.8 : 4 / 3), c = document.createElement("canvas"), W = (c.width = 960), H = (c.height = Math.round(960 / r)), g = c.getContext("2d")!, done = () => ok({ c, r });
    if (FLAGS.has(code)) { const i = new Image(); i.onload = () => { g.drawImage(i, 0, 0, W, H); done(); }; i.onerror = done; i.src = `/flags/${real ? "wide/" : ""}${code}.svg`; return; }
    const k = kit(code); g.fillStyle = k.fill; g.fillRect(0, 0, W, H); g.fillStyle = k.ink; g.globalAlpha = .16; for (let x = -H; x < W; x += 210) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.lineTo(x + H + 90, 0); g.lineTo(x + 90, H); g.fill(); }
    g.globalAlpha = 1; g.font = '900 250px "Red Hat Display Variable", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(code, W / 2, H * .52, W * .86); done();
  })));
  return p;
}

/** The whole flag in the wind behind the score, pinned at the outer edge and melting towards the black. Stops when off screen or when motion is reduced. */
export function Flag({ code, flip, className = "" }: { code: string; flip?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!, still = matchMedia("(prefers-reduced-motion: reduce)").matches; let id = 0, on = false, dead = false, src: Cloth | null = null, last = 0, shape: boolean | null = null;
    const draw = (t: number) => {
      if (dead || !src) return; if (!still && on) id = requestAnimationFrame(draw); if (t - last < 30 && last && !still) return; last = t;
      const W = c.clientWidth, H = c.clientHeight, q = Math.min(1.5, devicePixelRatio); if (!W) return; if (c.width !== Math.round(W * q) || c.height !== Math.round(H * q)) { c.width = Math.round(W * q); c.height = Math.round(H * q); }
      if (W / H > 1.45 !== shape) { load(); return; }
      // Never cropped: as tall as the board allows with room for the wave, then eased by up to 15% to meet its width.
      const w = c.width, h = c.height, s = t / 1000, { c: im, r } = src, top = h / 1.17, fw = Math.min(w, top * r * 1.15), fh = Math.min(top, fw / (r * .85)), amp = fh * .042, step = Math.max(2, Math.round(fw / 200)), cut = (im.width * step) / fw; g.clearRect(0, 0, w, h);
      for (let x = 0; x < fw; x += step) {
        const u = x / fw, a = amp * (.25 + u), p1 = u * 8.5 - s * 2.6, p2 = u * 17 - s * 4.1, dy = Math.sin(p1) * a + Math.sin(p2) * a * .32, slope = Math.cos(p1) * .8 + Math.cos(p2) * .35, X = flip ? w - x - step : x, sx = Math.max(0, Math.min(im.width - cut, flip ? im.width * (1 - u) - cut : im.width * u));
        g.globalAlpha = 1; g.drawImage(im, sx, 0, cut, im.height, flip ? X - 1 : X, (h - fh) / 2 + dy, step + 1, fh);
        g.globalCompositeOperation = "source-atop"; g.fillStyle = slope > 0 ? "#fff" : "#000"; g.globalAlpha = Math.abs(slope) * (slope > 0 ? .13 : .34); g.fillRect(X, 0, step, h); g.globalCompositeOperation = "source-over";
      }
      const dim = g.createLinearGradient(flip ? w : 0, 0, flip ? w - fw : fw, 0); dim.addColorStop(.08, "#000"); dim.addColorStop(.5, "rgba(0,0,0,.58)"); dim.addColorStop(.86, "rgba(0,0,0,.34)"); dim.addColorStop(1, "rgba(0,0,0,0)"); g.globalAlpha = 1; g.globalCompositeOperation = "destination-in"; g.fillStyle = dim; g.fillRect(0, 0, w, h); g.globalCompositeOperation = "source-over";
    };
    const load = () => { shape = c.clientWidth / Math.max(1, c.clientHeight) > 1.45; const mine = shape; void cloth(code, mine).then((x) => { if (dead || mine !== shape) return; src = x; last = 0; cancelAnimationFrame(id); id = requestAnimationFrame(draw); }); };
    load();
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && src) { cancelAnimationFrame(id); id = requestAnimationFrame(draw); } }), ro = new ResizeObserver(() => { last = 0; if (src && still) draw(1); });
    io.observe(c); ro.observe(c); return () => { dead = true; cancelAnimationFrame(id); io.disconnect(); ro.disconnect(); };
  }, [code, flip]);
  return <canvas ref={ref} className={`flag ${flip ? "flip" : ""} ${className}`} aria-hidden="true" />;
}
/** Small flat flag for lists. */
export const Mini = ({ c }: { c: string }) => FLAGS.has(c) ? <img className="mini-flag" src={`/flags/${c}.svg`} alt="" width={28} height={21} loading="lazy" /> : <i className="mini-flag" style={{ background: `linear-gradient(135deg, ${kit(c).fill} 62%, ${kit(c).ink} 62%)` }} aria-hidden="true" />;
