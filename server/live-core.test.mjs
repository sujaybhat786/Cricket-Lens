import test from "node:test";
import assert from "node:assert/strict";
import { ballsOf, body, changes, detail, fresh, kind, open, poll, shape, shapeCard } from "./live-core.mjs";
// Shaped like cricapi.com v1 responses.
const M = { id: "55fe0f15-6eb0-4ad5-835b-5564be4f6a21", name: "India vs Sri Lanka, 2nd T20I", matchType: "t20", status: "Sri Lanka need 45 runs", venue: "Barabati Stadium, Cuttack", dateTimeGMT: "2026-12-24T13:30:00", teams: ["India", "Sri Lanka"], matchStarted: true, matchEnded: false,
  score: [{ r: 188, w: 6, o: 20, inning: "India Inning 1" }, { r: 144, w: 4, o: 15.3, inning: "Sri Lanka Inning 1" }] };
test("overs become balls", () => { assert.equal(ballsOf(15.3), 93); assert.equal(ballsOf("20"), 120); assert.equal(ballsOf(undefined), 0); });
test("a match is reshaped", () => { const m = shape(M); assert.deepEqual(m.sc, [{ t: 0, r: 188, w: 6, n: 120 }, { t: 1, r: 144, w: 4, n: 93 }]); assert.equal(m.type, "T20I"); });
test("other competitions are left out", () => { assert.equal(shape({ ...M, teams: ["Sydney Thunder", "Hobart Hurricanes"] }), null); assert.equal(shape({ ...M, teams: undefined }), null); });
test("women's sides are marked", () => { const m = shape({ ...M, teams: ["India Women", "Sri Lanka Women"], score: [{ r: 1, w: 0, o: 1, inning: "Sri Lanka Women Inning 1" }] }); assert.equal(m.g, "f"); assert.equal(m.sc[0].t, 1); });
const T0 = Date.parse("2026-12-24T14:00:00Z"), other = { ...M, id: "x", teams: ["Sydney Thunder", "Hobart Hurricanes"] };
/** A pretend CricketData with `rows` matches, ours at position `at`, and a daily limit. */
const feed = ({ limit = 2000, rows = 60, at = 30, m = M, used = 0 } = {}) => { const f = { used, urls: [], at, m, down: false, fetch: async (url) => { f.urls.push(url); f.used++; if (f.down) throw new Error("down"); if (f.used > limit) return { json: async () => ({ status: "failure", reason: "hits exceeded", info: { hitsToday: f.used, hitsLimit: limit } }) }; if (url.includes("match_scorecard")) return { json: async () => (f.card ? { status: "success", data: { ...f.m, scorecard: f.card }, info: { hitsToday: f.used, hitsLimit: limit } } : { status: "failure", info: { hitsToday: f.used, hitsLimit: limit } }) }; const o = Number(new URL(url).searchParams.get("offset")); return { json: async () => ({ status: "success", data: Array.from({ length: Math.min(25, rows - o) }, (_, i) => (o + i === f.at ? f.m : other)), info: { hitsToday: f.used, hitsLimit: limit, totalRows: rows } }) }; } }; return f; };
/** A whole day with somebody always watching. */
const day = async (f, s = fresh(), from = Date.parse("2026-12-24T00:00:00Z"), secs = 86400) => { let n = 0; for (let t = 0; t < secs; t += 20) { const b = f.used; await poll(s, "K", from + t * 1000, f.fetch); if (f.used > b) n++; } return { s, n }; };
test("finds our match on a later page, then asks only for that page", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); assert.equal(f.used, 3); assert.deepEqual(s.pages, [25]); await poll(s, "K", T0 + 60000, f.fetch); assert.equal(f.used, 4); assert.match(f.urls[3], /offset=25/); });
test("asks no sooner than every 30 seconds", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); for (let i = 1; i < 30; i++) await poll(s, "K", T0 + i * 1000, f.fetch); assert.equal(f.used, 3); });
test("a full day of non-stop play stays inside the S plan", async () => { const f = feed({ m: { ...M, name: "India vs Sri Lanka, 2nd Test", matchType: "test" } }); await day(f); assert.ok(f.used <= 1990 && f.used > 1200, `used ${f.used}`); });
test("and inside the free plan", async () => { const f = feed({ limit: 100 }); await day(f); assert.ok(f.used <= 100, `used ${f.used}`); });
test("a day with no cricket costs little", async () => { const f = feed({ m: { ...M, matchStarted: false, score: [], dateTimeGMT: "2026-12-30T13:30:00" } }); await day(f); assert.ok(f.used < 300, `used ${f.used}`); });
test("the allowance comes back the next day", async () => { const f = feed({ limit: 100, used: 95 }), s = fresh(); await poll(s, "K", T0, f.fetch); const a = f.used; for (let i = 1; i < 60; i++) await poll(s, "K", T0 + i * 6e4, f.fetch); assert.ok(f.used <= a + 1, `${f.used - a} more`); f.used = 0; await poll(s, "K", Date.parse("2026-12-25T00:01:00Z"), f.fetch); assert.ok(f.used > 0); });
test("a match about to start is picked up a minute after its start", async () => { const f = feed({ m: { ...M, matchStarted: false, score: [] } }), s = fresh(), t = Date.parse("2026-12-24T13:25:00Z"); await poll(s, "K", t, f.fetch); assert.equal(s.next, Date.parse("2026-12-24T13:31:00Z")); f.m = M; await poll(s, "K", s.next, f.fetch); assert.equal(body(s, s.next).matches[0].started, true); });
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
// Shaped like match_scorecard on cricketdata.org.
const C = [{ inning: "India Inning 1", batting: [{ batsman: { id: "a", name: "Abhishek Sharma" }, "dismissal-text": "c Mendis b Theekshana", r: 52, b: 24, "4s": 5, "6s": 3 }, { batsman: { name: "Tilak Varma" }, "dismissal-text": "not out", r: 41, b: 30, "4s": 2, "6s": 1 }, { batsman: { name: "Arshdeep Singh" }, "dismissal-text": "", r: 0, b: 0 }], bowling: [{ bowler: { name: "Maheesh Theekshana" }, o: 3.4, m: 0, r: 31, w: 1 }], extras: { r: 7 } }];
const all = () => true;
test("a scorecard is reshaped", () => { const [c] = shapeCard({ teams: M.teams, scorecard: C }); assert.equal(c.t, 0); assert.deepEqual(c.bat[0], ["Abhishek Sharma", 52, 24, 5, 3, "c Mendis b Theekshana"]); assert.equal(c.bat[1][5], ""); assert.deepEqual(c.bowl[0], ["Maheesh Theekshana", 22, 0, 31, 1]); assert.equal(shapeCard({ teams: M.teams }), null); });
test("scorecards are fetched on a paid plan, and only for matches people watch", async () => {
  const m = { ...M, fantasyEnabled: true }, go = async (o, want) => { const f = feed({ m, ...o }), s = fresh(); f.card = C; for (let i = 0; i < 4; i++) await poll(s, "K", T0 + i * 6e4, f.fetch, [], want); return { f, s, n: f.urls.filter((u) => u.includes("scorecard")).length }; };
  assert.equal((await go({ limit: 100 }, all)).n, 0); assert.equal((await go({}, () => false)).n, 0); assert.equal((await go({ m: M }, all)).n, 0);
  const { s, n } = await go({}, all); assert.equal(n, 4); const d = detail(s, M.id, T0); assert.equal(d.card[0].bat.length, 3); assert.equal(d.m.card, true); assert.ok(!("fan" in d.m)); assert.equal(detail(s, "nope"), null);
});
test("opening a match asks for its scorecard straight away, once", async () => { const f = feed({ m: { ...M, fantasyEnabled: true } }), s = fresh(); f.card = C; await poll(s, "K", T0, f.fetch); open(s, M.id, T0 + 5000); await poll(s, "K", T0 + 5000, f.fetch, [], all); assert.ok(detail(s, M.id, T0 + 5000).card); const n = s.next; open(s, M.id, T0 + 6000); assert.equal(s.next, n); });
test("a match without a scorecard is not asked about again and again", async () => { const f = feed({ m: { ...M, fantasyEnabled: true } }), s = fresh(); for (let i = 0; i < 20; i++) await poll(s, "K", T0 + i * 6e4, f.fetch, [], all); assert.equal(f.urls.filter((u) => u.includes("scorecard")).length, 1); assert.equal(s.matches[0].sc[1].r, 144); });
test("a full day of watched cricket with scorecards stays inside the S plan", async () => { const f = feed({ m: { ...M, name: "India vs Sri Lanka, 2nd Test", matchType: "test", fantasyEnabled: true } }), s = fresh(); f.card = C; for (let t = 0; t < 86400; t += 20) await poll(s, "K", Date.parse("2026-12-24T00:00:00Z") + t * 1000, f.fetch, [], all); assert.ok(f.used <= 1990 && f.used > 1200, `used ${f.used}`); });
test("a five hour match on the S plan is looked at about every half minute", async () => { const f = feed({ m: { ...M, fantasyEnabled: true } }), s = fresh(); f.card = C; for (let t = 0; t < 5 * 3600; t += 5) await poll(s, "K", T0 + t * 1000, f.fetch, [], all); assert.ok(f.used > 450, `used ${f.used}`); });
test("the score history grows, never goes backwards and ignores repeats", async () => {
  const f = feed(), s = fresh(), at = (r, w, o) => { f.m = { ...M, score: [M.score[0], { r, w, o, inning: "Sri Lanka Inning 1" }] }; };
  at(10, 0, 2); await poll(s, "K", T0, f.fetch); await poll(s, "K", T0 + 6e4, f.fetch); at(22, 1, 3.2); await poll(s, "K", T0 + 12e4, f.fetch); at(10, 0, 2); await poll(s, "K", T0 + 18e4, f.fetch);
  assert.deepEqual(s.log[M.id].filter((x) => x[0] === 1), [[1, 10, 0, 12], [1, 22, 1, 20]]); assert.equal(s.matches[0].sc[1].r, 22);
});
test("wickets and milestones are noticed", () => { const a = shapeCard({ teams: M.teams, scorecard: C }), b = structuredClone(a); b[0].bat[1] = ["Tilak Varma", 55, 36, 3, 2, "b Pathirana"]; assert.deepEqual(changes(a, b, shape(M)).map((x) => [x.k, x.n]), [["50", "Tilak Varma"], ["W", "Tilak Varma"]]); assert.deepEqual(changes(undefined, b, shape(M)), []); });
test("a plan bought in the middle of a spent day is noticed within the hour", async () => { const f = feed({ limit: 100, used: 90 }), s = fresh(); await poll(s, "K", T0, f.fetch); const big = feed({ used: 91 }); for (let i = 1; i <= 62; i++) await poll(s, "K", T0 + i * 6e4, big.fetch); assert.equal(s.limit, 2000); assert.ok(s.next - (T0 + 62 * 6e4) <= 60000); });
test("winning the toss is not winning the match", () => { const { matchEnded, ...m } = M; assert.equal(shape({ ...m, status: "India won the toss and chose to bat" }).ended, false); });
test("a feed that stops moving is noticed", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); for (let i = 1; i < 30; i++) await poll(s, "K", T0 + i * 6e4, f.fetch); assert.equal(body(s, T0 + 30 * 6e4).matches[0].moved, new Date(T0).toISOString()); f.m = { ...M, score: [M.score[0], { r: 150, w: 4, o: 16, inning: "Sri Lanka Inning 1" }] }; await poll(s, "K", T0 + 31 * 6e4, f.fetch); assert.equal(s.matches[0].moved, new Date(T0 + 31 * 6e4).toISOString()); });
test("a match the feed has dropped stops being live, and comes back if it moves", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); for (let i = 1; i <= 30; i++) { s.next = 0; await poll(s, "K", T0 + i * 6e5, f.fetch); } const now = T0 + 300 * 6e4; assert.equal(body(s, now).matches.length, 0); f.m = { ...M, score: [M.score[0], { r: 170, w: 4, o: 18, inning: "Sri Lanka Inning 1" }] }; s.next = s.scan = 0; await poll(s, "K", now + 6e4, f.fetch); assert.equal(body(s, now + 6e4).matches.length, 1); });
const ended = { ...M, status: "India won by 30 runs", matchEnded: true, fantasyEnabled: true };
test("a finished match stays after the feed drops it, then goes after two weeks", async () => {
  const f = feed({ m: ended }), s = fresh(); await poll(s, "K", T0, f.fetch); assert.equal(body(s, T0).matches.length, 1); f.m = other;
  await poll(s, "K", T0 + 864e5, f.fetch); assert.equal(body(s, T0 + 864e5).matches[0].status, "India won by 30 runs"); await poll(s, "K", T0 + 15 * 864e5, f.fetch); assert.equal(body(s, T0 + 15 * 864e5).matches.length, 0);
});
test("a match dropped while it is still going does not stay", async () => { const f = feed(), s = fresh(); await poll(s, "K", T0, f.fetch); f.m = other; await poll(s, "K", T0 + 864e5, f.fetch); assert.equal(s.matches.length, 0); });
test("on the free plan a finished match gets its scorecard once, and only from spare calls", async () => {
  const n = (f) => f.urls.filter((u) => u.includes("scorecard")).length, go = async (used) => { const f = feed({ limit: 100, m: ended, used }), s = fresh(); f.card = C; for (let i = 0; i < 30; i++) await poll(s, "K", T0 + i * 36e4, f.fetch, [], all); return { f, s }; };
  const a = await go(0); assert.equal(n(a.f), 1); assert.ok(detail(a.s, M.id, T0).card); const b = await go(60); assert.equal(n(b.f), 0);
});
test("and is not asked about over and over when there is none", async () => { const f = feed({ limit: 100, m: ended }), s = fresh(); for (let i = 0; i < 30; i++) await poll(s, "K", T0 + i * 36e4, f.fetch, [], all); assert.equal(f.urls.filter((u) => u.includes("scorecard")).length, 1); });
