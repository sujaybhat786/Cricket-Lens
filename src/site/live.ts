import { useEffect, useMemo, useState } from "react";
import { get, type Fixture, type TeamRef } from "./data";
import { probFirst, remaining, type Model } from "./winprob";

export interface LiveMatch { id: string; no?: string; ev?: string; type: string; g: "m" | "f"; teams: [TeamRef, TeamRef]; venue: string; status: string; start: string | null; started: boolean; ended: boolean; toss?: [0 | 1, string]; card?: boolean; /** when the score last changed */ moved?: string; sc: { t: 0 | 1; r: number; w: number; n: number }[] }
/** bat: name, runs, balls, 4s, 6s, how out ("" while not out). bowl: name, balls, maidens, runs, wickets. */
export interface LiveInnings { t: 0 | 1; bat: [string, number, number, number, number, string][]; bowl: [string, number, number, number, number][]; ex: number }
/** Something that changed on the card. `at` is the score when we saw it: runs, wickets, balls. */
export interface LiveEvent { i: number; k: string; n: string; x?: string; at: [number, number, number] | null }
export interface LiveDetail { at: string | null; bad?: boolean; poll: number; m: LiveMatch; card: LiveInnings[] | null; log: [inn: number, runs: number, wkts: number, balls: number][]; ev: LiveEvent[] }
interface Feed { configured: boolean; at: string | null; bad?: boolean; poll: number; matches: LiveMatch[] }

/** Answers with nothing when this host has no live server: it sends a page, or a 404. */
async function ask<T>(path: string): Promise<T | null> { const r = await fetch(path), json = /json/.test(r.headers.get("content-type") ?? ""); if (!r.ok && r.status !== 404) throw new Error(String(r.status)); return r.ok && json ? r.json() : null; }

// One asker for the whole site, however many parts of the page show scores.
let last: Feed | undefined, bad = false, asked = 0, timer = 0, busy = false;
const subs = new Map<object, { every: number; tell: () => void }>();
const plan = () => {
  clearTimeout(timer); if (!subs.size || busy || last?.configured === false || document.visibilityState !== "visible") return;
  const every = Math.max(last?.poll ?? 60, Math.min(...[...subs.values()].map((s) => s.every)));
  timer = window.setTimeout(look, asked ? Math.max(0, every * (.95 + Math.random() * .1) * 1000 - (Date.now() - asked)) : 0);
};
async function look() {
  busy = true; asked = Date.now();
  try { last = { configured: false, at: null, poll: 300, matches: [], ...(await ask<Partial<Feed>>("/api/live")) }; bad = !!last.bad; } catch { bad = true; }
  busy = false; subs.forEach((s) => s.tell()); plan();
}
/** Every live score, for as long as the tab is visible. `every`: the fewest seconds between looks this part of the page needs. */
export function useLive(every = 0) {
  const [, tick] = useState(0);
  useEffect(() => { const me = {}; subs.set(me, { every, tell: () => tick((x) => x + 1) }); plan(); document.addEventListener("visibilitychange", plan); return () => { subs.delete(me); document.removeEventListener("visibilitychange", plan); plan(); }; }, [every]);
  return { wait: !last && !bad, on: last?.configured !== false, at: last?.at ?? undefined, bad, all: last?.matches, now: last?.matches.filter((m) => m.started && !m.ended) ?? [] };
}
/** One match with its scorecard and score history. */
export function useMatch(id: string | undefined) {
  const [s, set] = useState<{ id?: string; d?: LiveDetail | null; bad?: boolean }>({});
  useEffect(() => {
    if (!id) return; let on = true, t = 0, next = 0;
    const go = async () => {
      if (!on || document.visibilityState !== "visible") return; clearTimeout(t); if (Date.now() < next) { t = window.setTimeout(go, next - Date.now()); return; }
      let wait = 60; next = Date.now() + 2e4;
      try { const d = await ask<LiveDetail>(`/api/live/${id}`); wait = d ? (d.m.ended && d.card ? 900 : d.poll) : 300; if (on) set({ id, d, bad: d?.bad }); } catch { if (on) set((p) => (p.id === id ? { ...p, bad: true } : { id, bad: true })); }
      next = Date.now() + wait * (.95 + Math.random() * .1) * 1000; if (on) t = window.setTimeout(go, next - Date.now());
    };
    void go(); document.addEventListener("visibilitychange", go); return () => { on = false; clearTimeout(t); document.removeEventListener("visibilitychange", go); };
  }, [id]);
  return s.id === id ? s : {};
}
/** Is this live match that fixture? The same sides meet several times in a series, so the start has to agree too. */
export const isFixture = (m: LiveMatch, f: Fixture) => (!m.type || m.type === f.type) && m.g === f.g && f.teams.every((t) => m.teams.some((x) => x.c === t.c)) && (!m.start || Math.abs(Date.parse(m.start) - Date.parse(f.start ?? `${f.date}T12:00Z`)) < 20 * 36e5);

/** How long the score has stood still, once that is long enough to mean a break in play or a feed that has stopped, and the feed does not say why. */
export const stuck = (m: LiveMatch, now: number) => { const n = m.moved && m.started && !m.ended && m.sc.length ? Math.floor((now - Date.parse(m.moved)) / 6e4) : 0; return n < 15 || /stumps|lunch|tea\b|dinner|break|rain|delay|bad light|wet/i.test(m.status) ? "" : n < 120 ? `${n} minutes` : `${Math.floor(n / 60)} hours`; };
/** What the score means right now. `win` and `proj` are our estimates, and only exist for full-length one-day and T20 games. */
export function reading(m: LiveMatch, M?: Record<string, Model>) {
  const cur = m.sc.at(-1), first = m.sc[0], cut = /\b(rain|reduced|dls|d\/l|overs (game|match|a side))\b/i.test(m.status), chase = m.sc.length === 2;
  const mod = !M || cut || m.ended || !m.type || m.type === "Test" || m.sc.length > 2 ? undefined : M[m.type === "IPL" ? "ipl" : `${m.type === "ODI" ? "odi" : "t20i"}_${m.g}`];
  const pf = mod && cur ? probFirst(mod, chase, cur.n, cur.r, cur.w, first.r + 1) * 100 : null, max = mod?.max ?? 0, need = mod && chase ? first.r + 1 - cur!.r : 0, left = mod && cur ? max - cur.n : 0;
  const tot = ([0, 1] as const).map((t) => m.sc.filter((x) => x.t === t).reduce((a, x) => a + x.r, 0)), lead = cur ? tot[cur.t] - tot[1 - cur.t] : 0;
  return { cur, first, chase, max, need, left, lead, win: pf == null ? null : first.t ? 100 - pf : pf, proj: mod && cur && !chase && cur.n >= 12 && cur.w < 10 && left > 0 ? Math.round(cur.r + remaining(mod, cur.n, cur.w)) : null, rate: cur?.n ? (cur.r / cur.n) * 6 : null, ask: need > 0 && left > 0 ? (need / left) * 6 : null };
}
export function useReading(m?: LiveMatch) { const [M, set] = useState<Record<string, Model>>(); useEffect(() => { void get<Record<string, Model>>("wp.json").then(set, () => {}); }, []); return useMemo(() => (m ? reading(m, M) : null), [m, M]); }
