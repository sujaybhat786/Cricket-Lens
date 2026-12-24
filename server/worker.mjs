// The only code that runs on the server: /api/live and /api/live/<match>. Every other address is a static file.
import { DurableObject } from "cloudflare:workers";
import { body, detail, fresh, isLive, open, poll } from "./live-core.mjs";
import data from "../data/fixtures.json";

const FIX = data.fixtures.map((f) => ({ t: Date.parse(f.start ?? ""), s: JSON.stringify(f.teams ?? "") })).filter((f) => Number.isFinite(f.t)), STARTS = FIX.map((f) => f.t);
const WATCH = 15 * 60e3; // a match counts as watched for this long after somebody opened it

/** One of these exists for the whole site, so visitors in every city share the same calls to CricketData. */
export class LiveScores extends DurableObject {
  #s; #busy; #seen = new Map();
  #want = (m) => Date.now() - (this.#seen.get(m.id) ?? 0) < WATCH || (isLive(m) && FIX.some((f) => Math.abs(f.t - Date.parse(m.start ?? "")) < 36e5 && m.teams.every((t) => f.s.includes(t.n))));
  async #look() {
    this.#s ??= (await this.ctx.storage.get("s")) ?? fresh();
    if (Date.now() < this.#s.next) return;
    this.#busy ??= poll(this.#s, this.env.CRICKET_API_KEY, Date.now(), fetch, STARTS, this.#want).then(async (s) => { await this.ctx.storage.put("s", s); if (s.limit >= 1000) await this.ctx.storage.setAlarm(Math.max(Date.now() + 5000, s.next)); }).finally(() => { this.#busy = undefined; });
    await this.#busy;
  }
  /** On a paid plan the score is followed even when nobody is looking, so the run chart has no holes. */
  async alarm() { if (this.env.CRICKET_API_KEY) await this.#look(); }
  async get() { await this.#look(); return body(this.#s); }
  async one(id) { this.#seen.set(id, Date.now()); if (this.#seen.size > 200) this.#seen.clear(); await this.#look(); open(this.#s, id); await this.#look(); return detail(this.#s, id); }
}
const json = (b, ttl, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json", "cache-control": `public, max-age=10, s-maxage=${ttl}`, "x-content-type-options": "nosniff" } });

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), [, id] = u.pathname.match(/^\/api\/live(?:\/([\w-]{6,40}))?$/) ?? [];
    if (!/^\/api\/live(\/[\w-]{6,40})?$/.test(u.pathname)) return env.ASSETS.fetch(req);
    if (req.method !== "GET") return new Response(null, { status: 405 });
    if (!env.CRICKET_API_KEY) return json({ configured: false }, 300);
    const key = new Request(`${u.origin}${u.pathname}`), hit = await caches.default.match(key); if (hit) return hit;
    try { const o = env.LIVE.get(env.LIVE.idFromName("all")), b = id ? await o.one(id) : await o.get(), res = b ? json(b, 15) : json({ missing: true }, 60, 404); if (b) ctx.waitUntil(caches.default.put(key, res.clone())); return res; }
    catch { return json({ configured: true, bad: true, poll: 300, at: null, matches: [] }, 30, id ? 503 : 200); }
  },
};
