import { live } from "../../server/live-core.mjs";
export default async (req) => {
  const { status, body, ttl } = await live(new URL(req.url).searchParams, process.env.CRICKET_API_KEY);
  // Errors carry a 200-style cache lifetime too, so an upstream outage cannot turn into a stampede.
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "public, max-age=10", "netlify-cdn-cache-control": `public, durable, max-age=${ttl}, stale-while-revalidate=${ttl * 4}`, "netlify-vary": "query=id" } });
};
export const config = { path: "/api/live" };
