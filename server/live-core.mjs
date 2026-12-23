// Live scores from CricketData.org (cricapi.com v1), reshaped for the site.
// The key stays on the server. Every response is meant to be cached by the CDN,
// so upstream calls depend on the clock and not on how many people are watching.
const BASE = "https://api.cricapi.com/v1/";
const CODE = { India: "IND", Australia: "AUS", England: "ENG", "South Africa": "SA", "New Zealand": "NZ", "West Indies": "WI", Pakistan: "PAK", "Sri Lanka": "SL", Bangladesh: "BAN", Afghanistan: "AFG", Ireland: "IRE", Zimbabwe: "ZIM",
  "Chennai Super Kings": "CSK", "Delhi Capitals": "DC", "Gujarat Titans": "GT", "Kolkata Knight Riders": "KKR", "Lucknow Super Giants": "LSG", "Mumbai Indians": "MI", "Punjab Kings": "PBKS", "Rajasthan Royals": "RR", "Royal Challengers Bengaluru": "RCB", "Royal Challengers Bangalore": "RCB", "Sunrisers Hyderabad": "SRH" };
const TYPE = { t20: "T20I", odi: "ODI", test: "Test" };
const base = (n) => String(n ?? "").replace(/\s+Women$/i, "").trim();
const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const text = (x, n = 160) => String(x ?? "").slice(0, n);
/** "18.3" overs -> 111 balls */
export const ballsOf = (o) => { const [a, b = "0"] = String(o ?? 0).split("."); return num(a) * 6 + Math.min(5, num(b[0])); };

export function shape(m) {
  const names = (m.teams ?? []).slice(0, 2);
  if (names.length < 2 || !names.every((n) => CODE[base(n)])) return null;
  const teams = names.map((n) => ({ n: base(n), c: CODE[base(n)] })), women = names.some((n) => /women/i.test(n));
  const side = (s) => { const l = String(s ?? "").toLowerCase(), at = names.map((n) => l.indexOf(base(n).toLowerCase())); return at[1] >= 0 && (at[0] < 0 || at[1] < at[0]) ? 1 : 0; };
  return { id: text(m.id, 40), type: /^[A-Z]{2,4}$/.test(teams[0].c) && ["CSK", "DC", "GT", "KKR", "LSG", "MI", "PBKS", "RR", "RCB", "SRH"].includes(teams[0].c) ? "IPL" : TYPE[m.matchType] ?? "T20I", g: women ? "f" : "m", teams, venue: text(m.venue), status: text(m.status),
    start: m.dateTimeGMT ? text(m.dateTimeGMT, 19) + "Z" : null, started: !!m.matchStarted, ended: !!m.matchEnded,
    sc: (m.score ?? []).map((s) => ({ t: side(s.inning), r: num(s.r), w: num(s.w), n: ballsOf(s.o) })),
    inn: (m.scorecard ?? []).map((q) => ({ t: side(q.inning),
      bat: (q.batting ?? []).map((b) => ({ n: text(b.batsman?.name, 60), r: num(b.r), b: num(b.b), f: num(b["4s"]), s: num(b["6s"]), out: text(b["dismissal-text"], 90) })),
      bowl: (q.bowling ?? []).map((b) => ({ n: text(b.bowler?.name, 60), n2: ballsOf(b.o), m: num(b.m), r: num(b.r), w: num(b.w) })) })) };
}

/** @returns {{status:number, body:object, ttl:number}} */
export async function live(params, key, fetcher = fetch) {
  if (!key) return { status: 200, body: { configured: false }, ttl: 3600 };
  const id = params.get("id");
  if (id && !/^[0-9a-f-]{20,40}$/i.test(id)) return { status: 400, body: { error: "bad id" }, ttl: 3600 };
  try {
    const url = BASE + (id ? `match_scorecard?id=${id}&` : "currentMatches?offset=0&") + "apikey=" + encodeURIComponent(key);
    const r = await fetcher(url, { signal: AbortSignal.timeout(8000) }), j = await r.json();
    if (j.status !== "success") return { status: 502, body: { configured: true, error: "upstream" }, ttl: 60 };
    const at = new Date().toISOString();
    if (id) { const m = shape(j.data); return m ? { status: 200, body: { configured: true, at, match: m }, ttl: m.ended ? 600 : 30 } : { status: 404, body: { error: "not found" }, ttl: 300 }; }
    const matches = (j.data ?? []).map(shape).filter(Boolean);
    return { status: 200, body: { configured: true, at, matches }, ttl: matches.some((m) => m.started && !m.ended) ? 30 : 300 };
  } catch { return { status: 502, body: { configured: true, error: "upstream" }, ttl: 30 }; }
}
