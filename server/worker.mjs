// The only code that runs on the server: /api/live. Every other address is a static file.
import { DurableObject } from "cloudflare:workers";
import { body, fresh, poll } from "./live-core.mjs";
import data from "../data/fixtures.json";

const STARTS = data.fixtures.map((f) => Date.parse(f.start ?? "")).filter(Number.isFinite);

/** One of these exists for the whole site, so visitors in every city share the same calls to CricketData. */
export class LiveScores extends DurableObject {
  #s; #busy;
  async get() {
    this.#s ??= (await this.ctx.storage.get("s")) ?? fresh();
    if (Date.now() >= this.#s.next) { this.#busy ??= poll(this.#s, this.env.CRICKET_API_KEY, Date.now(), fetch, STARTS).then((s) => this.ctx.storage.put("s", s)).finally(() => { this.#busy = undefined; }); await this.#busy; }
    return body(this.#s);
  }
}
const json = (b, ttl) => new Response(JSON.stringify(b), { headers: { "content-type": "application/json", "cache-control": `public, max-age=10, s-maxage=${ttl}`, "x-content-type-options": "nosniff" } });

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname !== "/api/live") return env.ASSETS.fetch(req);
    if (req.method !== "GET") return new Response(null, { status: 405 });
    if (!env.CRICKET_API_KEY) return json({ configured: false }, 300);
    const key = new Request(`${u.origin}/api/live`), hit = await caches.default.match(key); if (hit) return hit;
    try { const res = json(await env.LIVE.get(env.LIVE.idFromName("all")).get(), 20); ctx.waitUntil(caches.default.put(key, res.clone())); return res; }
    catch { return json({ configured: true, bad: true, poll: 300, at: null, matches: [] }, 30); }
  },
};
