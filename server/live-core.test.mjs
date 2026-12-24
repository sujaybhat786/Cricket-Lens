import test from "node:test";
import assert from "node:assert/strict";
import { ballsOf, body, fresh, kind, poll, shape } from "./live-core.mjs";
// Shaped like cricapi.com v1 responses.
const M = { id: "55fe0f15-6eb0-4ad5-835b-5564be4f6a21", name: "India vs Sri Lanka, 2nd T20I", matchType: "t20", status: "Sri Lanka need 45 runs", venue: "Barabati Stadium, Cuttack", dateTimeGMT: "2026-12-24T13:30:00", teams: ["India", "Sri Lanka"], matchStarted: true, matchEnded: false,
  score: [{ r: 188, w: 6, o: 20, inning: "India Inning 1" }, { r: 144, w: 4, o: 15.3, inning: "Sri Lanka Inning 1" }] };
test("overs become balls", () => { assert.equal(ballsOf(15.3), 93); assert.equal(ballsOf("20"), 120); assert.equal(ballsOf(undefined), 0); });
test("a match is reshaped", () => { const m = shape(M); assert.deepEqual(m.sc, [{ t: 0, r: 188, w: 6, n: 120 }, { t: 1, r: 144, w: 4, n: 93 }]); assert.equal(m.type, "T20I"); });
test("other competitions are left out", () => { assert.equal(shape({ ...M, teams: ["Sydney Thunder", "Hobart Hurricanes"] }), null); assert.equal(shape({ ...M, teams: undefined }), null); });
test("women's sides are marked", () => { const m = shape({ ...M, teams: ["India Women", "Sri Lanka Women"], score: [{ r: 1, w: 0, o: 1, inning: "Sri Lanka Women Inning 1" }] }); assert.equal(m.g, "f"); assert.equal(m.sc[0].t, 1); });
const T0 = Date.parse("2026-12-24T14:00:00Z"), other = { ...M, id: "x", teams: ["Sydney Thunder", "Hobart Hurricanes"] };
/** A pretend CricketData with `rows` matches, ours at position `at`, and a daily limit. */
const feed = ({ limit = 2000, rows = 60, at = 30, m = M, used = 0 } = {}) => { const f = { used, urls: [], at, m, down: false, fetch: async (url) => { f.urls.push(url); f.used++; if (f.down) throw new Error("down"); if (f.used > limit) return { json: async () => ({ status: "failure", reason: "hits exceeded", info: { hitsToday: f.used, hitsLimit: limit } }) }; const o = Number(new URL(url).searchParams.get("offset")); return { json: async () => ({ status: "success", data: Array.from({ length: Math.min(25, rows - o) }, (_, i) => (o + i === f.at ? f.m : other)), info: { hitsToday: f.used, hitsLimit: limit, totalRows: rows } }) }; } }; return f; };
/** A whole day with somebody always watching. */
const day = async (f, s = fresh(), from = Date.parse("2026-12-24T00:00:00Z"), secs = 86400) => { let n = 0; for (let t = 0; t < secs; t += 20) { const b = f.used; await poll(s, "K", from + t * 1000, f.fetch); if (f.used > b) n++; } return { s, n }; };
test("finds our match on a later page, then asks only for that page", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); assert.equal(f.used, 3); assert.deepEqual(s.pages, [25]); await poll(s, "K", T0 + 60000, f.fetch); assert.equal(f.used, 4); assert.match(f.urls[3], /offset=25/); });
test("asks no sooner than every 45 seconds", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); for (let i = 1; i < 45; i++) await poll(s, "K", T0 + i * 1000, f.fetch); assert.equal(f.used, 3); });
test("a full day of non-stop play stays inside the S plan", async () => { const f = feed(); await day(f); assert.ok(f.used <= 1990 && f.used > 1200, `used ${f.used}`); });
test("and inside the free plan", async () => { const f = feed({ limit: 100 }); await day(f); assert.ok(f.used <= 90, `used ${f.used}`); });
test("a day with no cricket costs little", async () => { const f = feed({ m: { ...M, matchStarted: false, score: [], dateTimeGMT: "2026-12-30T13:30:00" } }); await day(f); assert.ok(f.used < 300, `used ${f.used}`); });
test("the allowance comes back the next day", async () => { const f = feed({ limit: 100, used: 95 }), s = fresh(); await poll(s, "K", T0, f.fetch); const a = f.used; await poll(s, "K", T0 + 3600e3, f.fetch); assert.equal(f.used, a); f.used = 0; await poll(s, "K", Date.parse("2026-12-25T00:01:00Z"), f.fetch); assert.ok(f.used > 0); });
test("a match about to start is picked up a minute after its start", async () => { const f = feed({ m: { ...M, matchStarted: false, score: [] } }), s = fresh(), t = Date.parse("2026-12-24T13:25:00Z"); await poll(s, "K", t, f.fetch); assert.equal(s.next, Date.parse("2026-12-24T13:31:00Z")); f.m = M; await poll(s, "K", s.next, f.fetch); assert.equal(body(s).matches[0].started, true); });
test("a match that changes page is found again", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); f.at = 2; await poll(s, "K", T0 + 60000, f.fetch); await poll(s, "K", s.next, f.fetch); assert.deepEqual(s.pages, [0]); });
test("an outage keeps the last score, says so, and backs off", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); f.down = true; const { n } = await day(f, s, T0 + 60000, 3600); assert.ok(n < 9, `${n} tries`); const b = body(s, T0 + 3600e3); assert.equal(b.bad, true); assert.equal(b.matches.length, 1); assert.equal(body(s, T0 + 4 * 3600e3).matches.length, 0); f.down = false; await poll(s, "K", s.next, f.fetch); assert.equal(body(s).bad, false); });
test("the key never reaches the browser", async () => { const f = feed(), s = fresh(); await poll(s, "SECRET", T0, f.fetch); assert.ok(!JSON.stringify([s, body(s, T0)]).includes("SECRET")); });
test("missing started and ended flags are worked out", () => { const { matchStarted, matchEnded, ...m } = M; assert.equal(shape(m).started, true); assert.equal(shape(m).ended, false); assert.equal(shape({ ...m, status: "India won by 44 runs" }).ended, true); });
test("the type comes from the name, then the feed, and is never guessed", () => {
  const o = (n) => [{ r: 1, w: 0, o: n, inning: "India Inning 1" }];
  assert.equal(kind({ name: "WI Women vs PAK Women, 2nd ODI", matchType: "t20", score: o(46.5) }), "ODI");
  assert.equal(kind({ name: "A vs B, 3rd Test", matchType: "test", score: o(120) }), "Test"); assert.equal(kind({ name: "A vs B", matchType: "odi" }), "ODI"); assert.equal(kind({ name: "A vs B" }), "");
  assert.equal(kind({ name: "A vs B", matchType: "t20", score: o(46.5) }), ""); // more overs than a T20 has
});
test("a fixture the feed lists only once play begins is found within two minutes, on the free plan too", async () => {
  const go = Date.parse("2026-12-24T13:30:00Z"), f = feed({ limit: 100, rows: 100, at: 60, m: { ...M, teams: ["X", "Y"] } }), s = fresh(); let t = go - 3 * 3600e3;
  for (; t < go + 1800e3; t += 5000) { if (t >= go) f.m = M; await poll(s, "K", t, f.fetch, [go]); if (s.matches.length) break; }
  assert.ok(t - go <= 120000, `${(t - go) / 60000} min late`);
});
test("the match and its series are read from the feed's own name", () => {
  const m = shape({ ...M, name: "India vs Sri Lanka, 2nd T20I, Sri Lanka tour of India, 2026" }); assert.equal(m.no, "2nd T20I"); assert.equal(m.ev, "Sri Lanka tour of India");
  assert.equal(shape(M).ev, ""); assert.equal(shape({ ...M, name: undefined }).no, "");
});
