import { useEffect, useRef } from "react";
import { FLAGS, kit } from "../teams";

const cache = new Map<string, Promise<HTMLCanvasElement>>();
/** The cloth: a national flag, or plain team colours for sides without one. Rasterised once. */
function cloth(code: string) {
  let p = cache.get(code);
  if (!p) cache.set(code, (p = new Promise((ok) => {
    const c = document.createElement("canvas"); c.width = 640; c.height = 480; const g = c.getContext("2d")!;
    if (FLAGS.has(code)) { const i = new Image(); i.onload = () => { g.drawImage(i, 0, 0, 640, 480); ok(c); }; i.onerror = () => ok(c); i.src = `/flags/${code}.svg`; return; }
    const k = kit(code); g.fillStyle = k.fill; g.fillRect(0, 0, 640, 480); g.fillStyle = k.ink; g.globalAlpha = .16; for (let x = -480; x < 640; x += 150) { g.beginPath(); g.moveTo(x, 480); g.lineTo(x + 480, 0); g.lineTo(x + 545, 0); g.lineTo(x + 65, 480); g.fill(); }
    g.globalAlpha = 1; g.font = '900 190px "Anybody Variable", sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(code, 320, 250, 560); ok(c);
  })));
  return p;
}

/** A flag in the wind, pinned at the outer edge and fading into the black. Stops when off screen or when motion is reduced. */
export function Flag({ code, flip, className = "" }: { code: string; flip?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!, still = matchMedia("(prefers-reduced-motion: reduce)").matches; let id = 0, on = false, dead = false, src: HTMLCanvasElement | null = null, last = 0;
    const draw = (t: number) => {
      if (dead || !src) return; if (!still && on) id = requestAnimationFrame(draw); if (t - last < 30 && last && !still) return; last = t;
      const W = c.clientWidth, H = c.clientHeight, q = Math.min(1.5, devicePixelRatio); if (!W) return; if (c.width !== Math.round(W * q)) { c.width = Math.round(W * q); c.height = Math.round(H * q); }
      const w = c.width, h = c.height, s = t / 1000, step = Math.max(2, Math.round(w / 170)), amp = h * .05, fw = Math.max(w, h * 1.24), fh = fw * .78; g.clearRect(0, 0, w, h);
      for (let x = 0; x < w; x += step) {
        const u = x / fw, a = amp * (.25 + u), p1 = u * 8.5 - s * 2.6, p2 = u * 17 - s * 4.1, dy = Math.sin(p1) * a + Math.sin(p2) * a * .32, slope = Math.cos(p1) * .8 + Math.cos(p2) * .35, X = flip ? w - x - step : x, sx = flip ? 640 * (1 - u) - (640 * step) / fw : 640 * u;
        g.globalAlpha = 1; g.drawImage(src, Math.max(0, sx), 0, (640 * step) / fw, 480, flip ? X - 1 : X, (h - fh) / 2 + dy, step + 1, fh);
        g.fillStyle = slope > 0 ? "#fff" : "#000"; g.globalAlpha = Math.abs(slope) * (slope > 0 ? .13 : .34); g.fillRect(X, 0, step, h);
      }
      g.globalAlpha = 1;
    };
    void cloth(code).then((x) => { if (dead) return; src = x; cancelAnimationFrame(id); id = requestAnimationFrame(draw); });
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && src) { cancelAnimationFrame(id); id = requestAnimationFrame(draw); } }), ro = new ResizeObserver(() => { last = 0; if (src && still) draw(1); });
    io.observe(c); ro.observe(c); return () => { dead = true; cancelAnimationFrame(id); io.disconnect(); ro.disconnect(); };
  }, [code, flip]);
  return <canvas ref={ref} className={`flag ${flip ? "flip" : ""} ${className}`} aria-hidden="true" />;
}
/** Small flat flag for lists. */
export const Mini = ({ c }: { c: string }) => FLAGS.has(c) ? <img className="mini-flag" src={`/flags/${c}.svg`} alt="" width={28} height={21} loading="lazy" /> : <i className="mini-flag" style={{ background: `linear-gradient(135deg, ${kit(c).fill} 62%, ${kit(c).ink} 62%)` }} aria-hidden="true" />;
