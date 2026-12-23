import type { Player, TeamBook, TeamRow } from "../data/types";
import { BOWL_TYPE_LABELS, PACE_TYPES, SPIN_TYPES } from "../data/types";
import type { Fmt } from "../data/format";
import type { RadarAxis } from "../viz/SmallCharts";

export const norm = (v: number | null | undefined, [lo, hi]: [number, number]) => (v == null ? 0 : Math.max(0, Math.min(1, (v - lo) / (hi - lo))));
const inv = (v: number | null | undefined, r: [number, number]) => (v == null ? 0 : 1 - norm(v, r)), n = (v: number | null | undefined) => v ?? "no data";
export const rate = ([r, b]: number[]) => (b ? +((r / b) * 6).toFixed(2) : null);

export function batterRadar(p: Player, f: Fmt): RadarAxis[] {
  const b = p.batting, P = (k: string) => b.phase[k], K = (k: string) => b.vsKind[k], early = b.acceleration[0]?.sr, late = b.acceleration[2]?.sr ?? b.acceleration[1]?.sr, acc = early && late ? late / early : null, resist = b.overall.outs ? b.overall.balls / b.overall.outs : b.overall.balls;
  const last = f.key === "Test" ? "2nd new\nball" : "Death", first = f.key === "Test" ? "New\nball" : "Power-\nplay";
  return [{ label: first, value: norm(P("1")?.sr, f.bat.p1), raw: `strike rate ${n(P("1")?.sr)} from ${P("1")?.balls ?? 0} balls` }, { label: last, value: norm(P("3")?.sr, f.bat.p3), raw: `strike rate ${n(P("3")?.sr)} from ${P("3")?.balls ?? 0} balls` },
    { label: "v pace", value: norm(K("pace")?.sr, f.bat.kind), raw: `strike rate ${n(K("pace")?.sr)} from ${K("pace")?.balls ?? 0} balls` }, { label: "v spin", value: norm(K("spin")?.sr, f.bat.kind), raw: `strike rate ${n(K("spin")?.sr)} from ${K("spin")?.balls ?? 0} balls` },
    { label: "Speeds\nup", value: norm(acc, [.8, 1.8]), raw: acc ? `scores ${acc.toFixed(2)} times as fast once set` : "no data" }, { label: "Hard to\nremove", value: norm(resist, f.bat.resist), raw: `${resist.toFixed(0)} balls per dismissal` }];
}
export function bowlerRadar(p: Player, f: Fmt): RadarAxis[] {
  const w = p.bowling, P = (k: string) => w.phase[k]?.econ, H = (h: string) => w.vsHand[h]?.econ;
  return [{ label: f.key === "Test" ? "New\nball" : "Power-\nplay", value: inv(P("1"), f.bowl.p1), raw: `${n(P("1"))} an over` }, { label: f.key === "Test" ? "Old\nball" : "Middle", value: inv(P("2"), f.bowl.p2), raw: `${n(P("2"))} an over` }, { label: f.key === "Test" ? "2nd new\nball" : "Death", value: inv(P("3"), f.bowl.p3), raw: `${n(P("3"))} an over` },
    { label: "Wickets", value: inv(w.overall.sr, f.bowl.sr), raw: `a wicket every ${n(w.overall.sr)} balls` }, { label: "Dots", value: norm(w.overall.dotPct, f.bowl.dot), raw: `${n(w.overall.dotPct)}% dot balls` },
    { label: "Same to\nboth hands", value: H("R") == null || H("L") == null ? 0 : 1 - Math.abs(norm(H("R"), f.bowl.p2) - norm(H("L"), f.bowl.p2)), raw: `right-handers ${n(H("R"))}, left-handers ${n(H("L"))} an over` }];
}
/** Rule-based notes, only where there are enough balls to say something. */
export function batterNotes(p: Player, f: Fmt) {
  const min = f.key === "Test" ? 90 : 30, rows = Object.entries(p.batting.vsType).filter(([t, a]) => t !== "unknown" && a.balls >= min).map(([t, a]) => ({ t, ...a, danger: (a.sr ?? 0) / f.par - (a.outs ? a.outs / (a.balls / (f.bat.resist[0] * 2.4)) : 0) }));
  if (rows.length < 2) return { good: null, bad: null };
  const best = rows.reduce((a, b) => (a.danger > b.danger ? a : b)), worst = rows.reduce((a, b) => (a.danger < b.danger ? a : b)), L = (t: string) => (BOWL_TYPE_LABELS[t] ?? t).toLowerCase();
  return { good: `Best against ${L(best.t)}: strike rate ${best.sr}, ${best.outs ? `out once every ${Math.round(best.balls / best.outs)} balls` : "never out"} in ${best.balls} balls.`, bad: `Most trouble against ${L(worst.t)}: strike rate ${worst.sr}, out ${worst.outs} time${worst.outs === 1 ? "" : "s"} in ${worst.balls} balls.` };
}
export function bowlerNote(p: Player, f: Fmt) {
  const min = f.key === "Test" ? 90 : 30, ph = Object.entries(p.bowling.phase).filter(([, a]) => a.balls >= min), hands = Object.entries(p.bowling.vsHand).filter(([, a]) => a.balls >= min); if (!ph.length) return null;
  const best = ph.reduce((a, b) => ((a[1].econ ?? 99) < (b[1].econ ?? 99) ? a : b)); let s = `Cheapest in the ${f.names[+best[0] - 1].toLowerCase()} overs: ${best[1].econ} an over with ${best[1].wkts} wickets.`;
  if (hands.length === 2) { const [a, b] = hands.sort((x, y) => (x[1].econ ?? 99) - (y[1].econ ?? 99)); s += ` Tighter to ${a[0] === "R" ? "right" : "left"}-handers (${a[1].econ} an over against ${b[1].econ}).`; }
  return s;
}
export function teamRadar(t: TeamRow, b: TeamBook, f: Fmt): RadarAxis[] {
  const G = Math.max(1, t.m.length), min = f.key === "Test" ? 200 : 60, depth = t.sq.filter((c) => c.bat[1] >= min && (c.bat[0] / c.bat[1]) * 100 >= f.par * .88).length, kind = (K: string[]) => t.sq.filter((c) => c.b && K.includes(c.b)).reduce((s, c) => s + c.bowl[1], 0) / 6 / G, all = kind(PACE_TYPES) + kind(SPIN_TYPES) || 1;
  const pp = rate(t.bat[0]), cp = rate(b.comp[0]) ?? 0, de = rate(t.bowl[2]), field = (t.ct + 2 * t.ro) / G, w = cp * .25, spin = (100 * kind(SPIN_TYPES)) / all, pace = (100 * kind(PACE_TYPES)) / all;
  return [{ label: "Batting\ndepth", value: norm(depth, [2, 9]), raw: `${depth} batters scoring at a good rate over ${min} balls or more` }, { label: f.key === "Test" ? "v new\nball" : "Power-\nplay", value: norm(pp, [cp - w, cp + w]), raw: `${n(pp)} an over, average ${cp}` }, { label: f.key === "Test" ? "2nd new\nball" : "Death\nbowling", value: inv(de, f.team.death), raw: `${n(de)} an over conceded` },
    { label: "Spin", value: norm(spin, f.team.spin), raw: `${spin.toFixed(0)}% of overs are spin` }, { label: "Pace", value: norm(pace, [30, 95]), raw: `${pace.toFixed(0)}% of overs are pace` }, { label: "Fielding", value: norm(field, f.key === "Test" ? [8, 17] : [3, 8]), raw: `${field.toFixed(1)} a match, counting catches and double for run-outs` }];
}
export const bookOf = (type: string, g: string) => (type === "IPL" ? "ipl" : `${type === "Test" ? "test" : type === "ODI" ? "odi" : "t20i"}_${g}`);
