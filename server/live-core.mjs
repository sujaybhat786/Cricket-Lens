// Live scores from CricketData.org (cricapi.com v1): one endpoint, currentMatches.
// The plan allows a fixed number of calls a day, so one Poller serves the whole site.
// It asks only when someone is watching, and spreads what is left of the day's calls.
const BASE = "https://api.cricapi.com/v1/";
const CODE = { India: "IND", Australia: "AUS", England: "ENG", "South Africa": "SA", "New Zealand": "NZ", "West Indies": "WI", Pakistan: "PAK", "Sri Lanka": "SL", Bangladesh: "BAN", Afghanistan: "AFG", Ireland: "IRE", Zimbabwe: "ZIM",
  "Chennai Super Kings": "CSK", "Delhi Capitals": "DC", "Gujarat Titans": "GT", "Kolkata Knight Riders": "KKR", "Lucknow Super Giants": "LSG", "Mumbai Indians": "MI", "Punjab Kings": "PBKS", "Rajasthan Royals": "RR", "Royal Challengers Bengaluru": "RCB", "Royal Challengers Bangalore": "RCB", "Sunrisers Hyderabad": "SRH" };
const base = (n) => String(n ?? "").replace(/\s+Women$/i, "").trim();
const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const text = (x, n = 160) => String(x ?? "").slice(0, n);
/** "18.3" overs -> 111 balls */
export const ballsOf = (o) => { const [a, b = "0"] = String(o ?? 0).split("."); return num(a) * 6 + Math.min(5, num(b[0])); };

/** The match's own name ("2nd ODI") first, then the feed's type. Empty when neither says, or when the overs bowled rule it out: never a guess. */
export function kind(m) {
  const of = (s) => /\bT20/i.test(s) ? "T20I" : /\bODI/i.test(s) ? "ODI" : /\bTest\b/i.test(s) ? "Test" : "", t = of(String(m.name ?? "")) || of(String(m.matchType ?? "")), most = Math.max(0, ...(m.score ?? []).map((s) => ballsOf(s.o)));
  return (t === "T20I" && most > 120) || (t === "ODI" && most > 300) ? "" : t;
}

export function shape(m) {
  const names = (m.teams ?? []).slice(0, 2);
  if (names.length < 2 || !names.every((n) => CODE[base(n)])) return null;
  const teams = names.map((n) => ({ n: base(n), c: CODE[base(n)] })), women = names.some((n) => /women/i.test(n));
  const side = (s) => { const l = String(s ?? "").toLowerCase(), at = names.map((n) => l.indexOf(base(n).toLowerCase())); return at[1] >= 0 && (at[0] < 0 || at[1] < at[0]) ? 1 : 0; };
  const [, no = "", ...ev] = String(m.name ?? "").split(/,\s*/); // "India vs Sri Lanka, 2nd T20I, Sri Lanka tour of India, 2026"
  return { id: text(m.id, 40), no: text(no, 60), ev: text(ev.filter((x) => !/^\d{4}([-/]\d+)?$/.test(x)).join(", "), 90), type: /^[A-Z]{2,4}$/.test(teams[0].c) && ["CSK", "DC", "GT", "KKR", "LSG", "MI", "PBKS", "RR", "RCB", "SRH"].includes(teams[0].c) ? "IPL" : kind(m), g: women ? "f" : "m", teams, venue: text(m.venue), status: text(m.status),
    start: m.dateTimeGMT ? text(m.dateTimeGMT, 19) + "Z" : null, started: m.matchStarted ?? !!m.score?.length, ended: m.matchEnded ?? /\b(won|drawn|draw|tied|abandoned|no result|cancelled)\b/i.test(String(m.status ?? "")),
    sc: (m.score ?? []).map((s) => ({ t: side(s.inning), r: num(s.r), w: num(s.w), n: ballsOf(s.o) })) };
}

export const isLive = (m) => m.started && !m.ended;
const FAST = 45, SCAN = 900, SPARE = 20, PAGES = 4;
/** Seconds until the daily allowance starts again. */
const left = (now) => 86400 - (Math.floor(now / 1000) % 86400);
export const fresh = () => ({ matches: [], at: null, day: "", used: 0, limit: 100, next: 0, scan: 0, pages: [], fails: 0 });

/** One look at the feed, if one is due. Changes and returns `s`. `now` is in milliseconds. `starts` are the start times of our own fixtures, which the feed may not list until play begins. */
export async function poll(s, key, now = Date.now(), fetcher = fetch, starts = []) {
  if (now < s.next) return s;
  const day = new Date(now).toISOString().slice(0, 10); if (day !== s.day) { s.day = day; s.used = 0; }
  if (s.used >= s.limit - SPARE) { s.next = now + left(now) * 1000; return s; }
  const page = async (o) => {
    s.used++;
    const r = await fetcher(`${BASE}currentMatches?offset=${o}&apikey=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(8000) }), j = await r.json();
    if (Number.isFinite(j.info?.hitsToday)) s.used = j.info.hitsToday; if (j.info?.hitsLimit > 0) s.limit = j.info.hitsLimit;
    if (j.status !== "success") throw new Error("upstream");
    return { raw: (j.data ?? []).length, rows: num(j.info?.totalRows), list: (j.data ?? []).map(shape).filter(Boolean).map((m) => ({ ...m, o })) };
  };
  const wide = now >= s.scan || !s.pages.length; let hits = 0;
  try {
    if (wide) { // look through the whole list to learn which pages hold our matches
      const all = []; let o = 0, rows = 1;
      while (o < rows && hits < PAGES && s.used < s.limit - SPARE) { const p = await page(o); hits++; all.push(...p.list); rows = p.rows; if (!p.raw) break; o += p.raw; }
      s.matches = [...new Map(all.map((m) => [m.id, m])).values()];
    } else for (const o of s.pages) { const p = await page(o); hits++; if (s.matches.some((m) => m.o === o && isLive(m) && !p.list.some((x) => x.id === m.id))) s.scan = 0; /* it moved to another page */ s.matches = [...s.matches.filter((m) => !p.list.some((x) => x.id === m.id)), ...p.list]; }
    s.at = new Date(now).toISOString(); s.fails = 0; s.pages = [...new Set(s.matches.filter(isLive).map((m) => m.o))];
    const each = left(now) / Math.max(1, s.limit - SPARE - s.used); // seconds each remaining call has to last
    if (wide) s.scan = now + Math.max(SCAN, each * hits * 4) * 1000;
    const soon = s.matches.filter((m) => !m.started && m.start).map((m) => Date.parse(m.start) + 60000).concat(starts.flatMap((t) => [1, 8, 20].map((min) => t + min * 60000))).filter((t) => t > now);
    s.scan = Math.min(s.scan, ...soon);
    if (s.pages.length) s.next = now + Math.max(FAST, each * s.pages.length * 1.3) * 1000; else s.next = s.scan;
    s.next = Math.min(s.next, now + left(now) * 1000); // a new day brings a new allowance
  } catch { s.fails++; s.next = now + Math.min(900, 60 * 2 ** (s.fails - 1)) * 1000; }
  return s;
}

/** What the browser gets. `poll` is how many seconds to wait before asking again. */
export function body(s, now = Date.now()) {
  const live = s.matches.some(isLive), old = s.at ? now - Date.parse(s.at) : 0;
  return { configured: true, at: s.at, bad: s.fails > 0, poll: live ? Math.max(FAST, Math.min(300, Math.round((s.next - now) / 1000))) : 300, matches: old > 3 * 3600e3 ? [] : s.matches.map(({ o, ...m }) => m) };
}
