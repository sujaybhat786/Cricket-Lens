import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type Ball, type Ev, type Match, scorecard } from "../data";

/** Everything the page shows at one moment of a match. `pos` balls have been bowled. */
export function stateAt(m: Match, pos: number) {
  const b: Ball | undefined = m.all[Math.max(0, Math.min(pos, m.all.length) - 1)];
  const inn = b?.inn ?? 0, tot = m.I.map((q, i) => (i < inn ? q.balls[q.balls.length - 1] : i === inn ? b : undefined));
  const lead = tot.reduce((s, x, i) => s + (x && !m.I[i].so ? (m.I[i].t ? -1 : 1) * x.tot : 0), 0);
  // The seam: win probability for limited overs, run lead for Tests.
  const p = m.prob ? (m.I[inn].p?.[b!.i - m.I[inn].start] ?? m.I[1]?.p?.at(-1) ?? 50) : 50 + 50 * Math.tanh(lead / 230);
  // Once it is won the winner's colour takes the field; the seam comes to rest clear of the type.
  const split = pos >= m.all.length && m.win !== undefined ? (m.win ? 0 : 100) : Math.max(9, Math.min(91, p));
  return { b, inn, tot, lead, p, split };
}
export type State = ReturnType<typeof stateAt>;
export const cardAt = (m: Match, inn: number, pos: number) => scorecard(m.I[inn], Math.max(0, pos - m.I[inn].start));

/** Plays the match back in about a minute, holding on the moments that mattered. */
export function useReplay(m: Match) {
  const N = m.all.length;
  const [pos, setPos] = useState(N), [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(1), [intro, setIntro] = useState(false);
  const ref = useRef({ pos: N, speed: 1 });
  ref.current.speed = speed;
  const key = useMemo(() => {
    const M = new Map<number, Ev>();
    for (const e of [...m.ev].sort((a, b) => b[4] - a[4]).slice(0, 16)) { const i = m.I[e[0]].start + e[1]; if (!M.has(i)) M.set(i, e); }
    return M;
  }, [m]);
  const seek = useCallback((p: number) => { ref.current.pos = p; setPos(p); setPlaying(false); setIntro(false); }, []);

  useEffect(() => {
    ref.current.pos = N; setPos(N); setPlaying(false); setIntro(false);
    if (N < 30 || document.visibilityState !== "visible" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0, t0 = 0;
    const end = () => { setPos(N); setIntro(false); };
    const step = (t: number) => { t0 ||= t; const k = Math.min(1, (t - t0) / 2300); setPos(Math.max(1, Math.round(N * (1 - (1 - k) ** 2.4)))); if (k < 1) id = requestAnimationFrame(step); else end(); };
    setIntro(true); id = requestAnimationFrame(step);
    const safety = setTimeout(end, 3200); // never leave a half-played score on screen
    return () => { cancelAnimationFrame(id); clearTimeout(safety); };
  }, [m, N]);

  useEffect(() => {
    if (!playing) return;
    const base = Math.max(24, Math.min(110, 52000 / N));
    let id = 0, last = performance.now(), owe = 0;
    const cost = (i: number) => { const b = m.all[i]; return base + (key.has(i) ? 1500 : b?.wk.length ? 620 : m.prob && (b?.four || b?.six) ? 230 : 0); };
    const step = (t: number) => {
      owe += Math.min(120, t - last) * ref.current.speed; last = t;
      let p = ref.current.pos, moved = false;
      while (p < N && owe >= cost(p - 1)) { owe -= cost(p - 1); p++; moved = true; }
      if (moved) { ref.current.pos = p; setPos(p); }
      if (p >= N) return setPlaying(false);
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [playing, m, N, key]);

  const toggle = useCallback(() => { setIntro(false); if (!playing && ref.current.pos >= N) { ref.current.pos = 1; setPos(1); } setPlaying(!playing); }, [playing, N]);
  return { pos, N, playing, toggle, seek, speed, setSpeed, key, intro };
}
export type Replay = ReturnType<typeof useReplay>;
