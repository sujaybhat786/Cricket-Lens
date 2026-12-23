import { useEffect, useRef, useState } from "react";
import type { Delivery } from "../data/types";

export const INK3 = "var(--ink-3)";

export const C = { six: "#00ff88", four: "#4da3ff", run: "#a9b8b0", dot: "#46544c", wkt: "#ff4d6d", ink: "#f2fff8", bg: "#050807", gold: "#ffc53d" };
/** First side to bat is green, the other blue, on every chart. */
export const TEAM = ["#00ff88", "#4da3ff"];
export function runColor(d: Delivery): string {
  return d.wk ? C.wkt : d.bd === 6 ? C.six : d.bd === 4 ? C.four : d.rt > 0 ? C.run : C.dot;
}
/** Draw charts at the width they are shown, so labels stay readable on a phone. */
export function useWidth(min = 280) {
  const ref = useRef<HTMLDivElement>(null), [w, set] = useState(720);
  useEffect(() => { const e = ref.current!; const f = () => set(Math.max(min, Math.round(e.clientWidth))); f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect(); }, [min]);
  return [ref, w] as const;
}

export function runClassLabel(d: Delivery): string {
  if (d.wk) return "wicket";
  if (d.bd === 6) return "six";
  if (d.bd === 4) return "four";
  if (d.rt === 0) return "dot";
  return `${d.rt}`;
}

/** Categories in donuts and stands. */
export const SERIES = ["#00ff88", "#4da3ff", "#ffc53d", "#ff4d6d", "#b18cff", "#22d3ee"];

/** Sequential heat for runs (dark surface -> hot). */
export function heat(t: number): string {
  // one-hue green ramp, dark -> bright
  const stops = ["#0d1f18", "#0e3a28", "#0d5a3a", "#0a7d4d", "#00a862", "#00d377", "#00ff88"];
  const i = Math.max(0, Math.min(stops.length - 1, Math.floor(t * (stops.length - 1) + 0.5)));
  return stops[i];
}

/** Diverging: negative -> red, mid -> gray, positive -> green. t in [-1, 1]. */
export function diverge(t: number): string {
  const clamp = Math.max(-1, Math.min(1, t));
  if (Math.abs(clamp) < 0.08) return "#2a3731";
  return clamp > 0
    ? ["#1d4a35", "#0f6b45", "#008550"][Math.min(2, Math.floor(clamp * 3))]
    : ["#5a2b37", "#842f45", "#a8324f"][Math.min(2, Math.floor(-clamp * 3))];
}

export function ballLabel(d: Delivery): string {
  return `${d.ov}.${d.b}`;
}

export function describeBall(d: Delivery): string {
  let s = `${d.bwl} to ${d.bat}`;
  if (d.wk) s += ` — WICKET (${d.wk.kind})`;
  else if (d.ek === "wides") s += " — wide";
  else if (d.ek === "noballs") s += ` — no-ball, ${d.rb} off the bat`;
  else if (d.ek) s += ` — ${d.re} ${d.ek}`;
  else s += ` — ${d.rb === 0 ? "dot" : d.rb === 4 ? "FOUR" : d.rb === 6 ? "SIX" : `${d.rb} run${d.rb > 1 ? "s" : ""}`}`;
  return s;
}
