/**
 * MODELLED positions. Open data records what happened to each ball, not where it
 * went, so shot direction and pitching point are drawn from priors (batting hand,
 * bowling type, runs, phase, dismissal) with a seed per delivery. The same ball
 * always lands in the same place, on every page. Ported from scripts/etl.py.
 */
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function rng(seed: string) { let a = hash(seed); const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f(); return f; }
type Rng = () => number;
const uni = (r: Rng, a: number, b: number) => a + (b - a) * r(), gauss = (r: Rng, m: number, s: number) => m + s * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
// Eight 45° sectors for a right-hander: straight, cover, point, third, fine, square leg, midwicket, long-on.
const W: Record<string, number[]> = {
  "pace|rot": [10, 12, 13, 9, 8, 12, 14, 10], "pace|four": [11, 13, 12, 12, 9, 10, 12, 9], "pace|six": [16, 9, 4, 2, 4, 10, 20, 18],
  "spin|rot": [10, 12, 11, 7, 6, 14, 15, 11], "spin|four": [12, 14, 11, 6, 4, 14, 13, 10], "spin|six": [20, 10, 3, 1, 2, 9, 19, 20],
}, LATE = [0, 0, 3, 6, 7, 5, 0, 0];
export type Kind = "pace" | "spin" | null;

export function wheel(r: Rng, runs: number, hand: string, kind: Kind, late: boolean): [number, number] {
  const w = W[`${kind ?? "pace"}|${runs >= 6 ? "six" : runs >= 4 ? "four" : "rot"}`].map((v, i) => v + (late ? LATE[i] : 0));
  let x = r() * w.reduce((a, b) => a + b, 0), s = 0; while (s < 7 && (x -= w[s]) > 0) s++;
  let a = s * 45 + uni(r, -21, 21); if (hand === "L") a = 360 - a;
  const d = runs >= 6 ? uni(r, 1.02, 1.14) : runs >= 4 ? 1 : runs === 3 ? uni(r, .62, .88) : runs === 2 ? uni(r, .45, .72) : uni(r, .22, .55);
  return [((a % 360) + 360) % 360, d];
}
/** [line, -1 leg to +1 off; length, metres from the batter's stumps] */
export function pitch(r: Rng, kind: Kind, what: string, wk: string | null, wh: [number, number] | null): [number, number] {
  const spin = kind === "spin", g: [number, number] = spin ? [3.2, 5.4] : [5.5, 8]; let len: number, line: number;
  if (wk === "bowled" || wk === "lbw" || wk === "hit wicket") { len = spin ? uni(r, 1.8, 4.2) : uni(r, 2.5, 6); line = gauss(r, .02, .1); }
  else if (wk === "stumped") { len = uni(r, 2.2, 4.5); line = gauss(r, .3, .22); }
  else if (wk === "caught" || wk === "caught and bowled") { len = uni(r, ...g) + uni(r, 0, 1.5); line = gauss(r, .28, .24); }
  else if (what === "bnd") { const back = !!wh && wh[0] > 90 && wh[0] < 270; if (back && !spin) { len = uni(r, 8.5, 10.8); line = gauss(r, .05, .2); } else { len = spin ? uni(r, 2.8, 5.2) : uni(r, 3.8, 6.2); line = gauss(r, .22, .24); } }
  else if (what === "wide") { line = r() < .5 ? uni(r, .85, 1.4) : uni(r, -1.3, -.75); len = uni(r, ...g); }
  else if (what === "dot") { len = uni(r, ...g); line = gauss(r, .18, .22); }
  else { len = uni(r, ...g) + uni(r, -.8, 1.2); line = gauss(r, .18, .28); }
  return [Math.max(-1.4, Math.min(1.4, line)), Math.max(.4, Math.min(11.5, len))];
}
