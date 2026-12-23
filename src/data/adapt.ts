import type { AccelBucket, BattingAgg, Delivery, KeyMoment, LabMatch, Player, PlayerIndexEntry, PlayerInningsEntry } from "./types";
import { PACE_TYPES, SPIN_TYPES } from "./types";
import { aggBatting, aggBowling } from "./analytics";
import type { PlayerLookup } from "./analytics";
import { fmtOf, phaseIn, type Fmt } from "./format";
import { pitch, rng, wheel, type Kind } from "./model";
import type { Match } from "../site/data";

const EK: Record<string, string | null> = { ".": null, w: "wides", n: "noballs", b: "byes", l: "legbyes", p: "penalty" };
const kindOf = (b?: string | null): Kind => (!b ? null : PACE_TYPES.includes(b) ? "pace" : SPIN_TYPES.includes(b) ? "spin" : null);
const place = (key: string, rb: number, rt: number, ek: string | null, wk: string | null, hand: string, kind: Kind, late: boolean) => {
  const r = rng(key), wh = rb > 0 ? wheel(r, rb, hand, kind, late) : null;
  return { wh, pm: pitch(r, kind, wk ? "wicket" : ek === "wides" ? "wide" : rb >= 4 ? "bnd" : rt === 0 ? "dot" : "runs", wk, wh) };
};
const STAYS = ["retired hurt", "retired not out"];

/** A decoded match in the shape the Labs work with. */
export function toLab(m: Match): LabMatch {
  const f = fmtOf(m.type), seen = new Set<string>(), nm = m.pl.map((p) => { const n = seen.has(p.n) ? `${p.n} (2)` : p.n; seen.add(n); return n; });
  const lookup: PlayerLookup = new Map(m.pl.map((p, i) => [nm[i], { id: p.i, name: nm[i], bat: p.h ?? "R", bowl: p.b ?? null, wk: !!p.w, uncertain: !!p.u }]));
  const run = [0, 0];
  const innings = m.I.map((q, inn) => {
    let ov = -1, k = 0;
    const deliveries = q.balls.map((b, j): Delivery => {
      k = b.ov === ov ? k + 1 : 0; ov = b.ov;
      const w = b.wk.find((x) => !STAYS.includes(x[1])) ?? b.wk[0], S = m.pl[b.s], ek = EK[b.e];
      return { ov: b.ov, b: b.b, bat: nm[b.s], bwl: nm[b.bw], ns: nm[b.ns], rb: b.r, re: b.x, rt: b.r + b.x, bd: b.six ? 6 : b.four ? 4 : 0, conc: b.conc, ek, i: b.i, cr: b.tot, cw: b.w,
        wk: w ? { kind: w[1], out: nm[w[2]] ?? "", fielders: w[3].map((x) => (typeof x === "number" ? nm[x] : x)) } : null, ph: phaseIn(f, b.ov), wp: q.p ? q.p[j] / 100 : null,
        ...place(`${m.id}:${inn}:${b.ov}:${k}`, b.r, b.r + b.x, ek, w && !STAYS.includes(w[1]) ? w[1] : null, S.h ?? "R", kindOf(m.pl[b.bw].b), b.ov >= f.cuts[1] && f.key !== "Test") };
    });
    const L = q.balls.at(-1), nth = m.I.slice(0, inn).filter((z) => z.t === q.t).length, target = q.so ? null : f.key === "Test" ? (inn === 3 ? run[1 - q.t] - run[q.t] + 1 : null) : inn === 1 ? q.tg?.[0] ?? run[1 - q.t] + 1 : null;
    if (!q.so) run[q.t] += L?.tot ?? 0;
    return { team: m.teams[q.t].n, code: m.teams[q.t].c, t: q.t, nth, so: q.so, label: `${m.teams[q.t].c}${q.so ? " Super Over" : f.key === "Test" ? ["", " 2nd"][nth] ?? "" : ""}`,
      total: L?.tot ?? 0, wickets: L?.w ?? 0, balls: L?.n ?? 0, target, targetBalls: Math.round((q.tg?.[1] ?? f.overs) * 6), deliveries };
  });
  return { id: m.id, fmt: f, teams: [m.teams[0].n, m.teams[1].n], short: [m.teams[0].c, m.teams[1].c], prob: m.prob, innings, lookup, keyMoments: moments(m, innings) };
}

function moments(m: Match, I: LabMatch["innings"]): KeyMoment[] {
  const text = new Map(m.ev.map((e) => [`${e[0]}|${e[1]}`, e])), all: KeyMoment[] = [];
  I.forEach((q, inn) => q.so || q.deliveries.forEach((d, j) => {
    const e = text.get(`${inn}|${j}`), prev = j ? q.deliveries[j - 1].wp : inn ? I[inn - 1].deliveries.at(-1)?.wp ?? null : .5;
    if (m.prob ? d.wp == null || prev == null || d.wp === prev : !e) return;
    const swing = m.prob ? Math.abs(d.wp! - prev!) : e![4];
    all.push({ i: d.i!, inn, team: q.code, ov: d.ov, b: d.b, swing, wpFrom: prev, wpTo: d.wp, bat: d.bat, bwl: d.bwl, rb: d.rb, rt: d.rt, wk: d.wk, score: `${d.cr}/${d.cw}`,
      desc: e && e[2] !== "swing" ? e[3] : d.wk ? `Wicket: ${d.wk.out}, ${d.wk.kind}` : d.bd === 6 ? "Six" : d.bd === 4 ? "Four" : d.rt === 0 ? "Dot ball" : `${d.rt} run${d.rt > 1 ? "s" : ""}` });
  }));
  const out: KeyMoment[] = [], used = new Set<string>();
  for (const x of all.sort((a, b) => b.swing - a.swing)) { const k = `${x.inn}|${x.ov}`; if (!used.has(k)) { used.add(k); out.push(x); } if (out.length === 12) break; }
  return out;
}

// ------------------------------------------------------------------ player dossiers
type Side = { I: [string, string, string, number, number, string?, number?][]; o: string; q: string; k: string; r: string; x: string; e: string; W: [number, string][]; O: [string, string][] };
export interface Dossier { i: string; n: string; h?: "R" | "L"; b?: string; w?: 1; u?: 1; f: Partial<Record<Fmt["key"], { bat?: Side; bowl?: Side }>> }
export interface PlayerRow { i: string; n: string; t: string; g?: "f"; h?: string; b?: string; w?: 1; u?: 1; f: Partial<Record<Fmt["key"], [runs: number, faced: number, wkts: number, given: number, bowled: number]>> }
const v = (s: string) => parseInt(s, 36);

function unpack(p: Dossier, s: Side | undefined, f: Fmt, side: "bat" | "bowl") {
  const out: Delivery[] = [], inns: { meta: Side["I"][0]; from: number }[] = []; if (!s) return { out, inns };
  const W = new Map(s.W); let i = 0;
  for (const meta of s.I) {
    inns.push({ meta, from: i });
    for (let n = 0; n < meta[4]; n++, i++) {
      const ov = v(s.o.slice(i * 2, i * 2 + 2)), [on, st] = s.O[v(s.q.slice(i * 2, i * 2 + 2))], rb = v(s.r[i]), re = v(s.x[i]), ek = EK[s.e[i]], wk = W.get(i) ?? null, hand = side === "bat" ? p.h ?? "R" : st || "R", kind = kindOf(side === "bat" ? st : p.b), k = v(s.k[i]);
      out.push({ ov, b: k + 1, bat: side === "bat" ? p.n : on, bwl: side === "bat" ? on : p.n, ns: "", rb, re, rt: rb + re, bd: rb === 6 ? 6 : rb === 4 ? 4 : 0, conc: rb + (ek === "wides" || ek === "noballs" ? re : 0), ek, cr: 0, cw: 0, m: meta[0], when: `${meta[1]} v ${meta[2]}`,
        wk: wk ? { kind: wk, out: side === "bat" ? p.n : on, fielders: [] } : null, ph: phaseIn(f, ov), wp: null, ...place(`${meta[0]}:${meta[3]}:${ov}:${k}`, rb, rb + re, ek, wk, hand, kind, ov >= f.cuts[1] && f.key !== "Test") });
    }
  }
  return { out, inns };
}
const groupAgg = <T,>(balls: Delivery[], key: (d: Delivery) => string | null, agg: (b: Delivery[]) => T) => { const G: Record<string, Delivery[]> = {}; for (const d of balls) { const k = key(d); if (k) (G[k] ??= []).push(d); } return Object.fromEntries(Object.entries(G).map(([k, b]) => [k, agg(b)])) as Record<string, T>; };
const count = (xs: (string | null | undefined)[]) => xs.reduce<Record<string, number>>((a, x) => { if (x) a[x] = (a[x] ?? 0) + 1; return a; }, {});
export const buckets = (f: Fmt) => [0, 1, 2, 3].map((j) => (j === 3 ? `${f.step * 3 + 1}+` : `${j * f.step + 1}–${(j + 1) * f.step}`));

/** Everything a dossier shows is recounted here from the balls themselves. */
export function toPlayer(p: Dossier, f: Fmt, row?: PlayerRow): Player {
  const e = p.f[f.key] ?? {}, A = unpack(p, e.bat, f, "bat"), B = unpack(p, e.bowl, f, "bowl"), lk: PlayerLookup = new Map();
  const add = (s: Side | undefined, bat: boolean) => s?.O.forEach(([n, st]) => { const x = lk.get(n) ?? { id: "", name: n, bat: "R", bowl: null, wk: false, uncertain: true }; if (bat) x.bowl = st || null; else x.bat = st || "R"; lk.set(n, x); });
  add(e.bat, true); add(e.bowl, false); lk.set(p.n, { id: p.i, name: p.n, bat: p.h ?? "R", bowl: p.b ?? null, wk: !!p.w, uncertain: !!p.u });
  const acc: Delivery[][] = [[], [], [], []], innings: PlayerInningsEntry[] = [], how: string[] = [], hp: string[] = [];
  A.inns.forEach(({ meta, from }) => { const L = A.out.slice(from, from + meta[4]); let n = 0; for (const d of L) { acc[Math.min(3, Math.floor(n / f.step))].push(d); if (d.ek !== "wides") n++; } innings.push({ m: meta[0], date: meta[1], opp: meta[2], runs: L.reduce((s, d) => s + d.rb, 0), balls: n, out: !!meta[5], prog: L.map((d) => d.rb) }); if (meta[5]) { how.push(meta[5]); hp.push(String(phaseIn(f, meta[6] ?? 0))); } });
  const bat = (b: Delivery[]) => aggBatting(b, p.n), fix = (a: BattingAgg, outs: number): BattingAgg => ({ ...a, outs, avg: outs ? +(a.runs / outs).toFixed(1) : null }), all = fix(bat(A.out), how.length), bowl = aggBowling(B.out);
  const list = <T extends { balls: number }>(G: Record<string, T>, get: (n: string) => object, min: number) => Object.entries(G).map(([name, a]) => ({ name, ...get(name), ...a })).filter((x) => x.balls >= min).sort((a, b) => b.balls - a.balls);
  return { id: p.i, name: p.n, team: row?.t ?? "", meta: { bat: p.h ?? "R", bowl: p.b ?? null, wk: !!p.w, uncertain: !!p.u }, role: bowl.balls > all.balls * 1.2 ? "bowler" : all.balls > bowl.balls * 2 ? "batter" : "all-rounder", lookup: lk,
    span: [[...A.inns, ...B.inns].map((x) => x.meta[1]).sort()[0] ?? "", [...A.inns, ...B.inns].map((x) => x.meta[1]).sort().at(-1) ?? ""], matches: new Set([...A.inns, ...B.inns].map((x) => x.meta[0])).size,
    batting: { overall: all, phase: groupAgg(A.out, (d) => String(d.ph), bat), vsKind: groupAgg(A.out, (d) => kindOf(lk.get(d.bwl)?.bowl), bat), vsType: groupAgg(A.out, (d) => lk.get(d.bwl)?.bowl ?? "unknown", bat), dismissals: count(how), dismissalPhase: count(hp),
      acceleration: buckets(f).map((bucket, j): AccelBucket => { const a = bat(acc[j]); return { bucket, sr: a.sr, balls: a.balls }; }), innings, vsBowlers: list(groupAgg(A.out, (d) => d.bwl, bat), (n) => ({ type: lk.get(n)?.bowl ?? null }), 6) as Player["batting"]["vsBowlers"] },
    bowling: { overall: bowl, phase: groupAgg(B.out, (d) => String(d.ph), aggBowling), vsHand: groupAgg(B.out, (d) => lk.get(d.bat)?.bat ?? "R", aggBowling), wicketKinds: count(B.out.map((d) => d.wk?.kind)), vsBatters: list(groupAgg(B.out, (d) => d.bat, aggBowling), (n) => ({ hand: lk.get(n)?.bat ?? "R" }), 6) as Player["bowling"]["vsBatters"] },
    balls: { bat: A.out, bowl: B.out } };
}
export type { PlayerIndexEntry };
