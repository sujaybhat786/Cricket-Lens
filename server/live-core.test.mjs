import test from "node:test";
import assert from "node:assert/strict";
import { ballsOf, live, shape } from "./live-core.mjs";
// Shaped like cricapi.com v1 responses.
const M = { id: "55fe0f15-6eb0-4ad5-835b-5564be4f6a21", name: "India vs Sri Lanka, 2nd T20I", matchType: "t20", status: "Sri Lanka need 45 runs", venue: "Barabati Stadium, Cuttack", dateTimeGMT: "2026-12-24T13:30:00", teams: ["India", "Sri Lanka"], matchStarted: true, matchEnded: false,
  score: [{ r: 188, w: 6, o: 20, inning: "India Inning 1" }, { r: 144, w: 4, o: 15.3, inning: "Sri Lanka Inning 1" }],
  scorecard: [{ inning: "India Inning 1", batting: [{ batsman: { name: "Shreyas Iyer" }, "dismissal-text": "c Mendis b Theekshana", r: 61, b: 34, "4s": 5, "6s": 3 }], bowling: [{ bowler: { name: "Maheesh Theekshana" }, o: 3.4, m: 0, r: 31, w: 2 }] }] };
const ok = (data) => async () => ({ json: async () => ({ status: "success", data }) }), q = (s = "") => new URLSearchParams(s);
test("overs become balls", () => { assert.equal(ballsOf(15.3), 93); assert.equal(ballsOf("20"), 120); assert.equal(ballsOf(undefined), 0); });
test("a match is reshaped", () => { const m = shape(M); assert.deepEqual(m.sc, [{ t: 0, r: 188, w: 6, n: 120 }, { t: 1, r: 144, w: 4, n: 93 }]); assert.equal(m.type, "T20I"); assert.equal(m.inn[0].bat[0].r, 61); assert.equal(m.inn[0].bowl[0].n2, 22); });
test("other competitions are left out", () => { assert.equal(shape({ ...M, teams: ["Sydney Thunder", "Hobart Hurricanes"] }), null); assert.equal(shape({ ...M, teams: undefined }), null); });
test("women's sides are marked", () => { const m = shape({ ...M, teams: ["India Women", "Sri Lanka Women"], score: [{ r: 1, w: 0, o: 1, inning: "Sri Lanka Women Inning 1" }] }); assert.equal(m.g, "f"); assert.equal(m.sc[0].t, 1); });
test("no key means off, cached for long", async () => { const r = await live(q(), undefined, () => assert.fail("must not call upstream")); assert.equal(r.body.configured, false); assert.equal(r.ttl, 3600); });
test("live list is cached for 30 seconds and never leaks the key", async () => { const r = await live(q(), "SECRET", ok([M])); assert.equal(r.ttl, 30); assert.equal(r.body.matches.length, 1); assert.ok(!JSON.stringify(r).includes("SECRET")); });
test("bad ids never reach upstream", async () => { const r = await live(q("id=../x&apikey=1"), "K", () => assert.fail("called")); assert.equal(r.status, 400); });
test("quota errors and outages back off", async () => { const a = await live(q(), "K", async () => ({ json: async () => ({ status: "failure", reason: "hits exceeded" }) })); assert.equal(a.status, 502); assert.equal(a.ttl, 60); const b = await live(q(), "K", async () => { throw new Error("down"); }); assert.equal(b.status, 502); });
test("empty scorecards survive", async () => { const r = await live(q("id=" + M.id), "K", ok({ ...M, scorecard: undefined, score: undefined, matchStarted: false })); assert.equal(r.status, 200); assert.deepEqual(r.body.match.inn, []); });
