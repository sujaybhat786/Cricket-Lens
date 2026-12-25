// Live scores from CricketData.org (cricapi.com v1): currentMatches for the list, match_scorecard for the
// batting and bowling of a match people are watching. On the free plan a scorecard costs ten calls, so it is asked for once, after the match.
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

/** Which of the two sides an innings belongs to: "Sri Lanka Inning 1" -> 1 */
const sideOf = (names) => (s) => { const l = String(s ?? "").toLowerCase(), at = names.map((n) => l.indexOf(base(n).toLowerCase())); return at[1] >= 0 && (at[0] < 0 || at[1] < at[0]) ? 1 : 0; };
const over = (s) => /\bwon\b(?! the toss)|\b(drawn|draw|tied|abandoned|no result|cancelled)\b/i.test(String(s ?? ""));

export function shape(m) {
  const names = (m.teams ?? []).slice(0, 2);
  if (names.length < 2 || !names.every((n) => CODE[base(n)])) return null;
  const teams = names.map((n) => ({ n: base(n), c: CODE[base(n)] })), women = names.some((n) => /women/i.test(n)), side = sideOf(names);
  const [, no = "", ...ev] = String(m.name ?? "").split(/,\s*/); // "India vs Sri Lanka, 2nd T20I, Sri Lanka tour of India, 2026"
  return { id: text(m.id, 40), no: text(no, 60), ev: text(ev.filter((x) => !/^\d{4}([-/]\d+)?$/.test(x)).join(", "), 90), type: /^[A-Z]{2,4}$/.test(teams[0].c) && ["CSK", "DC", "GT", "KKR", "LSG", "MI", "PBKS", "RR", "RCB", "SRH"].includes(teams[0].c) ? "IPL" : kind(m), g: women ? "f" : "m", teams, venue: text(m.venue), status: text(m.status),
    start: m.dateTimeGMT ? text(m.dateTimeGMT, 19) + "Z" : null, started: m.matchStarted ?? !!m.score?.length, ended: m.matchEnded ?? over(m.status), fan: !!m.fantasyEnabled, ...(m.tossWinner ? { toss: [side(m.tossWinner), /bat/i.test(m.tossChoice) ? "bat" : "bowl"] } : {}),
    sc: (m.score ?? []).map((s) => ({ t: side(s.inning), r: num(s.r), w: num(s.w), n: ballsOf(s.o) })) };
}

/** Batting and bowling, innings by innings. bat: name, runs, balls, 4s, 6s, how out ("" while not out). bowl: name, balls, maidens, runs, wickets. */
export function shapeCard(d) {
  const side = sideOf((d.teams ?? []).slice(0, 2)), name = (p) => text(p?.name ?? p, 60);
  const how = (b) => { const t = text(b["dismissal-text"] ?? b.dismissal, 90).trim(); return /^(not out|batting|yet to bat|-*)$/i.test(t) ? "" : t; };
  const inn = (d.scorecard ?? []).slice(0, 4).map((c) => ({ t: side(c.inning),
    bat: (c.batting ?? []).slice(0, 12).filter((b) => name(b.batsman)).map((b) => [name(b.batsman), num(b.r), num(b.b), num(b["4s"]), num(b["6s"]), how(b)]),
    bowl: (c.bowling ?? []).slice(0, 12).filter((b) => name(b.bowler)).map((b) => [name(b.bowler), ballsOf(b.o), num(b.m), num(b.r), num(b.w)]),
    ex: num(c.extras?.r) })).filter((c) => c.bat.length || c.bowl.length);
  return inn.length ? inn : null;
}

export const isLive = (m) => m.started && !m.ended && !m.lost;
/** A one-day or T20 score that has not moved for this long will not: the feed has dropped the match without a result. */
const LOST = 4 * 3600e3;
/** Finished matches stay this long after the feed stops listing them, so a result never vanishes before the full record is published. */
const KEEP = 14 * 864e5, KEPT = 40;
/** What one scorecard costs on the free plan. */
const CARD = 10;
const FAST = 30, SCAN = 900, SPARE = 20, PAGES = 4, PAID = 1000;
/** Seconds until the daily allowance starts again. */
const left = (now) => 86400 - (Math.floor(now / 1000) % 86400);
const balls = (m) => m.sc.reduce((a, x) => a + x.n, 0) + m.sc.length;
const runs = (m) => m.sc.reduce((a, x) => a + x.r + x.w, 0);
export const fresh = () => ({ matches: [], at: null, day: "", used: 0, limit: 100, next: 0, scan: 0, pages: [], fails: 0, cards: {}, log: {}, ev: {}, no: {}, probe: 0 });

/** Remembers the score each time it moves: [innings, runs, wickets, balls]. This is what the run chart is drawn from. */
function track(s, m) {
  if (!m.started) return; const L = (s.log[m.id] ??= []);
  m.sc.forEach((x, i) => { const z = L.findLast((e) => e[0] === i); if (!z || z[3] < x.n || (z[3] === x.n && (z[1] !== x.r || z[2] !== x.w))) { if (z && z[3] === x.n) L.splice(L.indexOf(z), 1); L.push([i, x.r, x.w, x.n]); } });
  if (L.length > 900) s.log[m.id] = L.filter((_, i) => i % 2 || i > 600);
}
/** What changed between two looks at the card: wickets, fifties, hundreds, five-fors. `at` is the score when we saw it, not the exact ball. */
export function changes(a, b, m) {
  const out = []; if (!a) return out;
  b.forEach((q, i) => {
    const o = a[i], z = m.sc[i], at = z ? [z.r, z.w, z.n] : null; if (!o) { out.push({ i, k: "new", n: m.teams[q.t].n, at }); }
    for (const x of q.bat) { const y = o?.bat.find((e) => e[0] === x[0]), was = y?.[1] ?? 0; for (const g of [50, 100, 150, 200]) if (was < g && x[1] >= g) out.push({ i, k: String(g), n: x[0], x: `${x[1]} off ${x[2]}`, at }); if (x[5] && !y?.[5]) out.push({ i, k: "W", n: x[0], x: `${x[5]}, ${x[1]} off ${x[2]}`, at }); }
    for (const x of q.bowl) { const y = o?.bowl.find((e) => e[0] === x[0]); if ((y?.[4] ?? 0) < 5 && x[4] >= 5) out.push({ i, k: "5w", n: x[0], x: `${x[4]} for ${x[3]}`, at }); }
  });
  return out;
}

/** One look at the feed, if one is due. Changes and returns `s`. `now` is in milliseconds. `starts` are the start times of our own fixtures, which the feed may not list until play begins.
 *  `want(match)` says whether anyone needs that match's scorecard. */
export async function poll(s, key, now = Date.now(), fetcher = fetch, starts = [], want = () => false) {
  for (const k of ["cards", "log", "ev", "no"]) s[k] ??= {}; // saved before these existed
  if (now < s.next) return s;
  const day = new Date(now).toISOString().slice(0, 10); if (day !== s.day) { s.day = day; s.used = 0; }
  // Out of calls: one look an hour until midnight UTC, from the ones held back. That also notices an upgraded plan the same day.
  const spent = s.used >= s.limit - SPARE; if (spent && now < (s.probe ?? 0)) { s.next = Math.min(s.probe, now + left(now) * 1000); return s; }
  if (spent) s.probe = now + 3600e3;
  let hits = 0;
  const ask = async (path) => {
    s.used++; hits++;
    const r = await fetcher(`${BASE}${path}&apikey=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(8000) }), j = await r.json();
    if (Number.isFinite(j.info?.hitsToday)) s.used = j.info.hitsToday; if (j.info?.hitsLimit > 0) s.limit = j.info.hitsLimit;
    return j;
  };
  const page = async (o) => {
    const j = await ask(`currentMatches?offset=${o}`); if (j.status !== "success") throw new Error("upstream");
    return { raw: (j.data ?? []).length, rows: num(j.info?.totalRows), list: (j.data ?? []).map(shape).filter(Boolean).map((m) => ({ ...m, o })) };
  };
  /** The further-on of two looks at one match, so a slower list never winds a score back. */
  const newer = (a, b) => (!a ? b : a.ended && !b.ended ? a : b.ended || balls(b) >= balls(a) ? { ...a, ...b, no: b.no || a.no, ev: b.ev || a.ev, fan: a.fan || b.fan, toss: b.toss ?? a.toss } : { ...b, sc: a.sc, status: a.status, toss: a.toss ?? b.toss });
  const put = (list) => { for (const m of list) { const i = s.matches.findIndex((x) => x.id === m.id), z = s.matches[i], n = newer(z, m); n.moved = z?.moved && !(z.ended !== n.ended || balls(z) !== balls(n) || runs(z) !== runs(n)) ? z.moved : new Date(now).toISOString(); if (i < 0) s.matches.push(n); else s.matches[i] = n; } };
  /** Is a scorecard due? Every look while a wanted match is on, and once more when it ends. On the free plan only once, afterwards, and only from calls the live scores can spare. */
  const due = (m) => { if (!m.fan || !m.started || !want(m) || s.no[m.id] > now) return false; return s.limit >= PAID ? !m.ended || !s.cards[m.id]?.done : m.ended && !s.cards[m.id] && s.used + CARD <= s.limit * .6; };
  const card = async (m) => {
    try {
      const j = await ask(`match_scorecard?id=${encodeURIComponent(m.id)}`), inn = j.status === "success" && j.data ? shapeCard(j.data) : null;
      if (!inn) { s.no[m.id] = now + (s.limit >= PAID ? 1800e3 : 12 * 3600e3); return false; } // not every match has one
      const x = shape({ ...j.data, fantasyEnabled: true, name: j.data.name || undefined, matchEnded: j.data.matchEnded ?? (m.ended || undefined) }); if (x) put([{ ...x, id: m.id, o: m.o, start: x.start ?? m.start }]);
      const z = s.matches.find((e) => e.id === m.id), old = s.cards[m.id]; s.ev[m.id] = [...(s.ev[m.id] ?? []), ...changes(old?.inn, inn, z)].slice(-80);
      s.cards[m.id] = { at: new Date(now).toISOString(), inn, done: z.ended }; return true;
    } catch { s.no[m.id] = now + 120e3; return false; }
  };
  const wide = now >= s.scan || (!s.pages.length && !s.matches.some(isLive));
  try {
    if (wide) { // look through the whole list to learn which pages hold our matches
      const all = []; let o = 0, rows = 1;
      while (o < rows && hits < PAGES && (!hits || s.used < s.limit - SPARE)) { const p = await page(o); all.push(...p.list); rows = p.rows; if (!p.raw) break; o += p.raw; }
      if (o < rows) all.push(...s.matches.filter((m) => m.o >= o)); // not reached this time
      const ids = new Set(all.map((m) => m.id)); let kept = 0; s.matches = s.matches.filter((m) => ids.has(m.id) || (m.ended && m.sc.length > 0 && now - Date.parse(m.start ?? "") < KEEP && ++kept <= KEPT && ids.add(m.id))); put(all);
      for (const k of ["cards", "log", "ev", "no"]) for (const id of Object.keys(s[k])) if (!ids.has(id)) delete s[k][id];
    }
    const seen = new Set(); for (const m of s.matches.filter(due)) if (s.used < s.limit - SPARE && (await card(m))) seen.add(m.id);
    if (!wide) for (const o of s.pages) if (s.matches.some((m) => m.o === o && isLive(m) && !seen.has(m.id))) { const p = await page(o); if (s.matches.some((m) => m.o === o && isLive(m) && !seen.has(m.id) && !p.list.some((x) => x.id === m.id))) s.scan = 0; /* it moved to another page */ put(p.list); }
    s.matches.forEach((m) => track(s, m));
    for (const m of s.matches) m.lost = m.type !== "Test" && m.started && !m.ended && m.sc.length > 0 && now - Date.parse(m.moved) > LOST;
    s.at = new Date(now).toISOString(); s.fails = 0; s.pages = [...new Set(s.matches.filter(isLive).map((m) => m.o))];
    // Seconds each remaining call has to last. Cricket is never on all day, so this leans forward; it is worked out afresh every time, so the calls never run out.
    const each = (left(now) * (s.limit < PAID ? 1.3 : .6)) / Math.max(1, s.limit - SPARE - s.used);
    if (wide) s.scan = now + Math.max(SCAN, each * hits * 3) * 1000;
    const soon = s.matches.filter((m) => !m.started && m.start).map((m) => Date.parse(m.start) + 60000).concat(starts.flatMap((t) => [1, 8, 20].map((min) => t + min * 60000))).filter((t) => t > now);
    s.scan = Math.min(s.scan, ...soon);
    const live = s.matches.filter(isLive), cost = live.filter(due).length + s.pages.filter((o) => live.some((m) => m.o === o && !due(m))).length;
    if (live.length) s.next = now + Math.max(FAST, each * Math.max(1, cost)) * 1000; else s.next = s.scan;
    if (s.used >= s.limit - SPARE) s.next = Math.max(now + 6e4, s.probe ?? 0);
    s.next = Math.min(s.next, now + left(now) * 1000); // a new day brings a new allowance
  } catch { s.fails++; s.next = now + Math.min(900, 60 * 2 ** (s.fails - 1)) * 1000; }
  return s;
}

const wait = (s, live, now, least) => (live ? Math.max(least, Math.min(300, Math.round((s.next - now) / 1000) + 2)) : 300);
/** What the browser gets. `poll` is how many seconds to wait before asking again. */
export function body(s, now = Date.now()) {
  const old = s.at ? now - Date.parse(s.at) : 0;
  return { configured: true, at: s.at, bad: s.fails > 0, poll: wait(s, s.matches.some(isLive), now, 45), matches: s.matches.filter((m) => !m.lost && (m.ended || old <= 3 * 3600e3)).map(({ o, fan, lost, ...m }) => ({ ...m, card: !!s.cards?.[m.id] })) };
}
/** One match in full. */
export function detail(s, id, now = Date.now()) {
  const m = s.matches.find((x) => x.id === id); if (!m) return null; const { o, fan, ...x } = m, c = s.cards?.[id];
  return { at: s.at, bad: s.fails > 0, poll: wait(s, isLive(m), now, 25), m: { ...x, card: !!c }, card: c?.inn ?? null, log: s.log?.[id] ?? [], ev: s.ev?.[id] ?? [] };
}
/** Someone opened this match. If its scorecard is not here yet and can be had, ask at the next chance instead of waiting. */
export function open(s, id, now = Date.now()) { const m = s.matches.find((x) => x.id === id); if (m?.fan && m.started && !s.cards?.[id] && !(s.no?.[id] > now) && !s.fails && s.limit >= PAID && s.used < s.limit - SPARE) s.next = 0; }
