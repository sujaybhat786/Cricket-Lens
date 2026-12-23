import { useEffect, useState } from "react";

export interface TeamRef { n: string; c: string }
/** h batting hand, b bowling type, w keeps wicket, u those facts are uncertain */
export interface Style { h?: "R" | "L"; b?: string; w?: 1; u?: 1 }
export interface Person extends Style { i: string; n: string }
export interface Card {
  id: string; type: string; g: "m" | "f"; teams: [TeamRef, TeamRef]; date: string; end: string; venue: string; city: string; event: string; sid: string;
  no: string; res: string; win?: 0 | 1; pom?: Person[]; sc: [number, number, number, number, number][]; sp?: number[];
}
export interface Fixture {
  id: string; type: string; g: string; teams: [TeamRef, TeamRef]; date: string; start: string | null; venue: string; city: string; event: string; sid: string; no: string;
  result?: string; winner?: string; scores?: string[]; pom?: string;
}
export interface Series { id: string; name: string; g: string; teams: Record<string, string>; from: string; to: string; m: string[] }
export interface Leader extends Person { team: string; v: number; sub: string }
export interface Index {
  built: string; latest: string; archive: { matches: number; balls: number }; matches: Card[]; series: Series[]; fixtures: Fixture[];
  leaders: Record<string, { runs: Leader[]; wkts: Leader[]; sixes: Leader[] }>;
}
export interface RawInnings {
  t: 0 | 1; o: string; s: string; n: string; w: string; r: string; x: string; e: string; W: [number, string, number, (number | string)[]][];
  z?: number[]; y?: [number, number][]; dec?: 1; so?: 1; p?: number[]; tg?: [number, number];
}
export type Ev = [inn: number, ball: number, kind: string, text: string, weight: number, swing?: number];
export interface MatchDoc extends Omit<Card, "sc" | "sp"> { toss: [number, string] | null; pl: (Person & { t: 0 | 1 })[]; inn: RawInnings[]; ev: Ev[]; story: string[]; pre: Pre }
export interface Ground { m: number; avg: number | null; ch: number | null; spin: [number | null, number]; pace: [number | null, number]; since: string }
export interface Battle { x: Person; y: Person; cx: string; cy: string; r: number; b: number; o: number; m: number; s?: string }
/** The match as it looked that morning. Nothing in here saw the match itself. */
export interface Pre { h: { n: number; w: Record<string, number>; since: string | null; last: [string, string, string][] }; v: Ground | null; b: Battle[] }
export interface Squaddie extends Person { s: [runs: number, faced: number, wkts: number, given: number, bowled: number] }
export interface Preview extends Fixture {
  b: string; v: Ground | null; par: { n: number; lo: number[]; mid: number[]; hi: number[]; tot: [number, 0 | 1][]; where: "ground" | "sides" } | null; toss: { n: number; bat: number; won: number };
  battles: Battle[]; mx: { x: string[]; y: string[]; c: (0 | [number, number, number])[][] }[];
  h2h: { n: number; w: [number, number]; since: string | null; last: { id: string | null; date: string; res: string; city: string }[] };
  ground: { n: number; avg: number | null; first: number; since: string | null }; form: Record<string, [string | null, string, string, string, string][]>; squad: Record<string, Squaddie[]>; from: Record<string, [string, string]>; announced: boolean;
}
export interface Rec { m: number; i: number; r: number; b: number; o: number; h: [number, boolean]; "50": number; "100": number; "4": number; "6": number; bb: number; br: number; w: number; "5": number; best: [number, number] }
export interface PlayerDoc extends Person {
  team: string; dob?: string; rec: Record<string, Rec>;
  form: Record<"bat" | "bowl", [date: string, id: string, a: number, b: number, c: boolean | number, fmt: string, opp: string, has: number][]>;
  duels: Record<"bat" | "bowl", [string, Person, number, number, number][]>;
}

const cache = new Map<string, Promise<unknown>>();
/** Fetch once per path. A failure is not cached, so a retry can succeed. */
export function get<T>(path: string): Promise<T> {
  let p = cache.get(path);
  if (!p) {
    p = fetch(`/d/${path}`).then((r) => {
      if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) throw new Error(r.status === 200 ? "404" : String(r.status));
      return r.json();
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p as Promise<T>;
}
export function useData<T>(path: string | null) {
  const [s, set] = useState<{ path: string | null; data?: T; error?: string }>({ path: null });
  const [n, retry] = useState(0);
  useEffect(() => {
    if (!path) return;
    let on = true;
    get<T>(path).then((data) => on && set({ path, data }), (e: Error) => on && set({ path, error: e.message }));
    return () => { on = false; };
  }, [path, n]);
  return { ...(s.path === path ? s : {}), retry: () => retry((x) => x + 1) } as { data?: T; error?: string; retry: () => void };
}

// ------------------------------------------------------------------ decoding
const v = (c: string) => parseInt(c, 36);
export interface Ball {
  i: number; inn: number; ov: number; b: number; s: number; ns: number; bw: number; r: number; x: number; e: string; four: boolean; six: boolean;
  wk: [number, string, number, (number | string)[]][]; conc: number; legal: boolean; tot: number; w: number; n: number;
}
export interface Innings { t: 0 | 1; so: boolean; dec: boolean; balls: Ball[]; start: number; p?: number[]; tg?: [number, number] }
export interface Match extends MatchDoc { I: Innings[]; all: Ball[]; prob: boolean }
const STAYS = ["retired hurt", "retired not out"];
export const NOT_BOWLER = ["run out", "retired hurt", "retired not out", "retired out", "obstructing the field", "timed out"];

export function decode(m: MatchDoc): Match {
  const all: Ball[] = [];
  const I = m.inn.map((q, inn): Innings => {
    const run4 = new Set(q.z), nb = new Map(q.y), wk = new Map<number, Ball["wk"]>();
    for (const w of q.W) wk.set(w[0], [...(wk.get(w[0]) ?? []), w]);
    const start = all.length, balls: Ball[] = [];
    let i = 0, tot = 0, w = 0, n = 0;
    [...q.o].forEach((c, ov) => {
      let b = 0;
      for (let k = v(c); k > 0; k--, i++) {
        const r = v(q.r[i]), x = v(q.x[i]), e = q.e[i], legal = e !== "w" && e !== "n", W = wk.get(i) ?? [];
        if (legal) { b++; n++; }
        tot += r + x; w += W.filter((z) => !STAYS.includes(z[1])).length;
        const ball: Ball = { i: all.length, inn, ov, b: legal ? b : b + 1, s: v(q.s[i]), ns: v(q.n[i]), bw: v(q.w[i]), r, x, e, four: r === 4 && !run4.has(i), six: r === 6 && !run4.has(i),
          wk: W, conc: r + (nb.get(i) ?? (legal ? 0 : x)), legal, tot, w, n };
        balls.push(ball); all.push(ball);
      }
    });
    return { t: q.t, so: !!q.so, dec: !!q.dec, balls, start, p: q.p, tg: q.tg };
  });
  return { ...m, I, all, prob: !!m.inn[0]?.p };
}

export interface Bat { p: number; r: number; b: number; f: number; s: number; out?: Ball["wk"][0]; by?: number; at?: Ball; order: number }
export interface Bowl { p: number; n: number; r: number; w: number; m: number; d: number; order: number }
/** Scorecard for one innings after `upto` balls (all of them by default), so it can be rewound. */
export function scorecard(I: Innings, upto = I.balls.length) {
  const bat = new Map<number, Bat>(), bowl = new Map<number, Bowl>(), fow: { p: number; r: number; w: number; at: Ball }[] = [], ex = { w: 0, n: 0, b: 0, l: 0, p: 0 } as Record<string, number>;
  let ovRuns = 0, ovLegal = 0, ov = -1, stand = { r: 0, b: 0 };
  for (const x of I.balls.slice(0, upto)) {
    for (const p of [x.s, x.ns]) if (!bat.has(p)) bat.set(p, { p, r: 0, b: 0, f: 0, s: 0, order: bat.size });
    const B = bat.get(x.s)!, q = bowl.get(x.bw) ?? { p: x.bw, n: 0, r: 0, w: 0, m: 0, d: 0, order: bowl.size };
    bowl.set(x.bw, q);
    B.r += x.r; if (x.e !== "w") B.b++; if (x.four) B.f++; if (x.six) B.s++;
    q.r += x.conc; if (x.legal) q.n++; if (x.legal && !x.conc) q.d++;
    if (x.ov !== ov) { ov = x.ov; ovRuns = 0; ovLegal = 0; }
    ovRuns += x.conc; if (x.legal) ovLegal++;
    if (ovLegal === 6 && x.legal && ovRuns === 0) q.m++;
    if (x.x) ex[x.e === "." ? "p" : x.e] += x.x;
    stand = { r: stand.r + x.r + x.x, b: stand.b + (x.e !== "w" ? 1 : 0) };
    for (const w of x.wk) {
      const O = bat.get(w[2]) ?? { p: w[2], r: 0, b: 0, f: 0, s: 0, order: bat.size };
      O.out = w; O.by = x.bw; O.at = x; bat.set(w[2], O);
      if (!NOT_BOWLER.includes(w[1])) q.w++;
      if (!STAYS.includes(w[1])) { fow.push({ p: w[2], r: x.tot, w: x.w, at: x }); stand = { r: 0, b: 0 }; }
    }
  }
  return { bat: [...bat.values()], bowl: [...bowl.values()], fow, ex, stand };
}

export function howOut(m: Match, b: Bat): string {
  if (!b.out) return "not out";
  const [, k, , f] = b.out, by = short(m.pl[b.by!].n), F = f.map((x) => (typeof x === "number" ? short(m.pl[x].n) : x)).filter(Boolean);
  if (k === "caught") return F[0] === by ? `c & b ${by}` : `c ${F[0] ?? "sub"} b ${by}`;
  if (k === "caught and bowled") return `c & b ${by}`;
  if (k === "bowled") return `b ${by}`;
  if (k === "lbw") return `lbw b ${by}`;
  if (k === "stumped") return `st ${F[0] ?? ""} b ${by}`;
  if (k === "run out") return F.length ? `run out (${F.join("/")})` : "run out";
  if (k === "hit wicket") return `hit wicket b ${by}`;
  return k;
}
/** Surname, keeping particles: "Wanindu Hasaranga" -> "Hasaranga", "Quinton de Kock" -> "de Kock". */
export function short(n: string) {
  const p = n.split(" ");
  if (p.length < 2) return n;
  const k = p.findIndex((x, i) => i > 0 && /^(de|van|der|von|du|le|O'|Ul|ul)$/.test(x));
  return k > 0 ? p.slice(k).join(" ") : p[p.length - 1];
}
export const overs = (n: number) => `${Math.floor(n / 6)}${n % 6 ? "." + (n % 6) : ""}`;
export const score = (r: number, w: number, dec?: number | boolean) => (w === 10 ? `${r}` : `${r}/${w}${dec ? "d" : ""}`);
const D = (o: Intl.DateTimeFormatOptions) => (s: string) => new Date(s.length > 10 ? s : s + "T12:00Z").toLocaleDateString("en-GB", { ...o, ...(s.length > 10 ? {} : { timeZone: "UTC" }) });
export const day = D({ day: "numeric", month: "short" });
export const dayYear = D({ day: "numeric", month: "short", year: "numeric" });
export const span = (a: string, b: string) => (a === b ? day(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)}–${day(b)}` : `${day(a)} – ${day(b)}`);
export const gender = (x: { g: string }) => (x.g === "f" ? "Women" : "");
