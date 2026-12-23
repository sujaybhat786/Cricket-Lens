// Cloudflare Pages version of the same endpoint.
import { live } from "../../server/live-core.mjs";
export async function onRequestGet({ request, env, waitUntil }) {
  const u = new URL(request.url), id = u.searchParams.get("id"), key = new Request(`${u.origin}/api/live${id ? `?id=${encodeURIComponent(id)}` : ""}`), hit = await caches.default.match(key);
  if (hit) return hit;
  const { status, body, ttl } = await live(u.searchParams, env.CRICKET_API_KEY);
  const res = new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": `public, max-age=10, s-maxage=${ttl}` } });
  waitUntil(caches.default.put(key, res.clone())); return res;
}
