import { gender, overs, score, span, day, type Card, type Fixture, type Index, type TeamRef } from "./data";
import { isFixture, type LiveMatch } from "./live";

export interface DoneSide { sc?: string; past?: string; ov?: string }
/** A finished match, wherever we know it from: our records, a fixture with its result, or the live feed. */
export interface Done {
  id: string; to: string; type: string; g: string; teams: [TeamRef, TeamRef]; event: string; sid?: string; no: string; city: string; venue: string;
  end: string; when: string; res: string; win: 0 | 1 | null; sides: [DoneSide, DoneSide]; pom?: string; /** we hold every ball */ full: boolean;
}
const near = (a: string, b: string, d: number) => Math.abs(Date.parse(a) - Date.parse(b)) < d * 864e5;
const same = (a: { type: string; g: string; teams: TeamRef[] }, b: { type: string; g: string; teams: TeamRef[] }) => a.type === b.type && a.g === b.g && a.teams.every((t) => b.teams.some((x) => x.c === t.c));
/** "India won by 5 wkts" as we write it. */
export const plain = (s: string) => s.replace(/ Women\b/g, "").replace(/\bwkts?\b/g, (w) => (w === "wkt" ? "wicket" : "wickets"));
const winner = (m: LiveMatch) => { const i = m.teams.findIndex((t) => new RegExp(`^${t.n}.* won`, "i").test(m.status)); return i < 0 ? null : (i as 0 | 1); };

/** A fixture brought up to date: once it is over it takes its result from the live feed, unless we typed one in. */
export function settle<T extends Fixture>(f: T, live?: LiveMatch[]): T {
  const m = f.result ? undefined : live?.find((x) => x.ended && isFixture(x, f)); if (!m) return f;
  const w = winner(m), of = (c: string) => { const t = m.teams.findIndex((x) => x.c === c), S = m.sc.filter((x) => x.t === t); return S.length ? S.map((x) => score(x.r, x.w)).join(" & ") + (S.length === 1 && f.type !== "Test" ? ` (${overs(S[0].n)})` : "") : ""; };
  return { ...f, result: plain(m.status), winner: w == null ? undefined : m.teams[w].n, scores: f.teams.map((t) => of(t.c)) };
}
/** Our fixtures, settled. They go once we hold the full record. */
export const fixtures = (ix: Index, live?: LiveMatch[]): Fixture[] => ix.fixtures.filter((f) => !ix.matches.some((c) => same(c, f) && f.date >= c.date && f.date <= c.end)).map((f) => settle(f, live));
export const fromCard = (c: Card): Done => ({ id: c.id, to: `/match/${c.id}`, type: c.type, g: c.g, teams: c.teams, event: c.event, sid: c.sid, no: c.no + (gender(c) ? ", Women" : ""), city: c.city, venue: c.venue, end: c.end, when: span(c.date, c.end), res: c.res, win: c.win ?? null, pom: c.pom?.map((p) => p.n).join(", "), full: true,
  sides: [0, 1].map((t) => { const S = c.sc.filter((x) => x[0] === t), L = S.map((x) => score(x[1], x[2], x[4])); return { sc: L.at(-1), past: L.slice(0, -1).join(" & ") || undefined, ov: S.length === 1 && c.type !== "Test" ? overs(S[0][3]) : undefined }; }) as Done["sides"] });
export const fromFixture = (f: Fixture): Done => ({ id: f.id, to: `/preview/${f.id}`, type: f.type, g: f.g, teams: f.teams, event: f.event, sid: f.sid, no: f.no, city: f.city, venue: f.venue, end: (f.start ?? f.date).slice(0, 10), when: day(f.start ?? f.date), res: f.result ?? "", win: f.teams[0].n === f.winner ? 0 : f.teams[1].n === f.winner ? 1 : null, pom: f.pom, full: false,
  sides: [0, 1].map((t) => { const [, s = "", ov] = (f.scores?.[t] ?? "").match(/^(.*?)(?: \(([\d.]+)\))?$/) ?? [], L = s.split(" & ").filter(Boolean); return { sc: L.at(-1), past: L.slice(0, -1).join(" & ") || undefined, ov }; }) as Done["sides"] });
const fromLive = (m: LiveMatch, ix: Index): Done => { const s = ix.series.find((s) => s.g === m.g && m.teams.every((t) => s.teams[t.c]) && near(s.to, m.start!, 21)); return { id: m.id, to: `/live/${m.id}`, type: m.type, g: m.g, teams: m.teams, event: s?.name || m.ev || "International", sid: s?.id, no: (m.no || m.type) + (m.g === "f" ? ", Women" : ""), city: m.venue.split(", ").at(-1) ?? "", venue: m.venue.split(", ")[0], end: (m.start ?? "").slice(0, 10), when: m.start ? day(m.start) : "", res: plain(m.status), win: winner(m), full: false,
  sides: [0, 1].map((t) => { const S = m.sc.filter((x) => x.t === t), L = S.map((x) => score(x.r, x.w)); return { sc: L.at(-1), past: L.slice(0, -1).join(" & ") || undefined, ov: S.length === 1 && m.type !== "Test" ? overs(S[0].n) : undefined }; }) as Done["sides"]  }; };

/** Every finished match, newest first. */
export function recent(ix: Index, live?: LiveMatch[]): Done[] {
  const F = fixtures(ix, live), extra = (live ?? []).filter((m) => m.ended && m.type && m.sc.length && m.start && !ix.fixtures.some((f) => isFixture(m, f)) && !ix.matches.some((c) => same(c, m) && near(c.date + "T12:00Z", m.start!, 1)));
  return [...F.filter((f) => f.result).map(fromFixture), ...extra.map((m) => fromLive(m, ix)), ...ix.matches.map(fromCard)].sort((a, b) => b.end.localeCompare(a.end));
}
