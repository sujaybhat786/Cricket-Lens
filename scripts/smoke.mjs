/** After a deploy: npm run smoke -- https://your-address
 * Checks the live site the way a visitor, a chat app and a search engine see it. */
import { readFileSync } from "node:fs";
const S = (process.argv[2] ?? JSON.parse(readFileSync("package.json", "utf8")).homepage).replace(/\/$/, ""), ix = JSON.parse(readFileSync("public/d/index.json", "utf8")), bad = [];
let n = 0; const ok = (t, name) => { n++; if (!t) bad.push(name); };
const get = async (p, o) => { const r = await fetch(S + p, { signal: AbortSignal.timeout(20000), ...o }); return { r, t: await r.text() }; }, tag = (t, p) => t.match(new RegExp(`property="${p}" content="([^"]*)"`))?.[1];
const m = ix.matches[0], f = ix.fixtures.find((x) => !x.result) ?? ix.fixtures[0], P = ["/", "/labs", "/live", "/matches", "/about", "/schedule", "/series", "/players", "/teams", "/stats", `/series/${m.sid}`, `/match/${m.id}`, `/match/${m.id}/scorecard`, `/match/${m.id}/players`, `/match/${m.id}/teams`, `/preview/${f.id}`, "/player/ba607b88"];
const heads = await Promise.all(P.map(async (p) => {
  const { r, t } = await get(p); ok(r.status === 200, `${p} answers ${r.status}`); ok(new URL(r.url).pathname === p, `${p} redirects to ${r.url}`);
  ok(/og:title/.test(t) && /name="description"/.test(t), `${p} has no share title`); ok(t.includes(`<link rel="canonical" href="${S}/`), `${p} names another address: ${t.match(/canonical" href="([^"]*)/)?.[1]}`);
  const img = tag(t, "og:image"); if (img) { const i = await fetch(img); await i.arrayBuffer(); ok(i.ok && i.headers.get("content-type") === "image/png", `${p} share image: ${i.status}`); } return tag(t, "og:title");
}));
ok(heads[P.indexOf(`/match/${m.id}`)]?.includes(m.teams[0].n), "the match page has the wrong title for shared links");
const h = await get("/"), js = h.t.match(/\/app\/[^"]+\.js/)?.[0], a = await get(js), d = await get("/d/index.json"), live = JSON.parse(d.t);
ok(/default-src 'self'.*static\.cloudflareinsights\.com/.test(h.r.headers.get("content-security-policy") ?? ""), "security headers are missing, or block the visitor counter"); const parts = [...new Set(a.t.match(/[\w-]+-[\w-]{8}\.(?:js|css)/g) ?? [])], gone = (await Promise.all(parts.map(async (f) => ((await get(`/app/${f}`)).r.ok ? "" : f)))).filter(Boolean);
ok(parts.length > 10 && !gone.length, `parts of the site are missing: ${gone.join(", ") || "none listed"}`);
{ const { r } = await get("/app/not-there-12345678.js"); ok(r.status === 404 && /max-age=0/.test(r.headers.get("cache-control") ?? ""), "browsers would remember a missing file"); } ok(/max-age=300/.test(d.r.headers.get("cache-control") ?? ""), "data cache rule is missing");
ok(live.built === ix.built, `data on the site is from ${live.built}, here it is ${ix.built}`);
for (const p of ["/match/nope", "/nope"]) { const { r } = await get(p); ok(r.status === 404, `${p} should be a 404, is ${r.status}`); }
{ const { r, t } = await get("/live/any"); ok(r.status === 200 && new URL(r.url).pathname === "/live/any" && t.includes("/app/"), "live match pages do not open"); }
const sm = await get("/sitemap.xml"); ok(sm.t.includes(`<loc>${S}/match/${m.id}</loc>`), "the sitemap names another address"); ok((await get("/robots.txt")).t.includes(`${S}/sitemap.xml`), "robots.txt names another address");
if (S.startsWith("https://")) {
  ok(/max-age/.test(h.r.headers.get("strict-transport-security") ?? ""), "browsers are not told to stay on https");
  const plain = await fetch(S.replace("https:", "http:"), { redirect: "manual" }).catch(() => null); ok(plain && plain.status >= 300 && plain.status < 400, "http:// does not forward to https://");
  if (S.split(".").length === 2) ok(await fetch(S.replace("//", "//www.")).then((r) => r.ok, () => false), "the www address does not open");
}
{ const { r } = await get("/api/live/00000000-none"); ok(r.status === 404, `an unknown live match answers ${r.status}`); }
const api = await get("/api/live"); let j = {}; try { j = JSON.parse(api.t); } catch { /* reported below */ } ok(typeof j.configured === "boolean", `the live endpoint answers ${api.r.status}`);
console.log(`${S}: ${n} checks, ${bad.length} problems. Newest match ${live.latest}. Live scores ${j.configured ? (j.bad ? "ON BUT FAILING" : `on, ${j.matches.length} of our matches in the feed`) : "off"}.`); bad.forEach((b) => console.log("  - " + b)); process.exit(bad.length ? 1 : 0);
