// After `vite build`: one HTML file and one share image per match, fixture and series,
// so links unfurl with the real score in WhatsApp, X and search. The app then takes over.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import wawoff2 from "wawoff2";
import { kits } from "../src/site/teams.ts";

const SITE = (process.env.SITE_URL || process.env.URL || process.env.CF_PAGES_URL || "https://cricastra.netlify.app").replace(/\/$/, "");
const J = (p) => JSON.parse(readFileSync(p, "utf8")), ix = J("dist/d/index.json"), fonts = readdirSync("dist/assets").filter((f) => /^(anybody-latin-wdth|archivo-latin-wght)-normal/.test(f)).map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`).join(""),
  tpl = readFileSync("dist/index.html", "utf8").replace("<!--meta-->", fonts + "<!--meta-->");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const font = async (p) => Buffer.from(await wawoff2.decompress(readFileSync(`node_modules/@fontsource/${p}.woff2`)));
mkdirSync("node_modules/.cache/og", { recursive: true });
const files = []; // one at a time: the decompressor reuses its memory between calls
for (const p of ["anybody/files/anybody-latin-900-normal", "archivo/files/archivo-latin-700-normal"]) { const f = `node_modules/.cache/og/${p.split("/")[2]}.ttf`; if (!existsSync(f)) writeFileSync(f, await font(p)); files.push(f); }

function card({ codes, a, b, split, top, line }) {
  const [K, L] = kits(...codes), x = Math.round(12 * split);
  const layer = (k, id) => `<g clip-path="url(#${id})"><rect width="1200" height="630" fill="${k.fill}"/><g fill="${k.ink}"><text x="56" y="82" font-family="Archivo" font-weight="700" font-size="30">${esc(top)}</text><text x="56" y="215" font-family="Anybody Black, Anybody" font-weight="900" font-size="64">${codes[0]}</text><text x="1144" y="215" text-anchor="end" font-family="Anybody Black, Anybody" font-weight="900" font-size="64">${codes[1]}</text>
    ${[[a, 56, "start"], [b, 1144, "end"]].map(([s, X, t]) => s.map((v, i) => `<text x="${X}" y="${s.length > 1 ? 330 + i * 116 : 390}" text-anchor="${t}" font-family="Anybody Black, Anybody" font-weight="900" font-size="${s.length > 1 ? 104 : v.length > 5 ? 128 : 160}">${esc(v)}</text>`).join("")).join("")}</g></g>`;
  const st = Array.from({ length: 34 }, (_, i) => `<path d="M${x - 8} ${i * 19 + 12} ${x - 1} ${i * 19 + 5}M${x + 8} ${i * 19 + 12} ${x + 1} ${i * 19 + 5}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><clipPath id="p"><rect width="${x}" height="630"/></clipPath><clipPath id="q"><rect x="${x}" width="${1200 - x}" height="630"/></clipPath></defs>${layer(K, "p")}${layer(L, "q")}<rect x="${x - 11}" width="22" height="630" fill="#a3122a"/><g stroke="#f6efe2" stroke-width="3" stroke-linecap="round">${st}</g>
    <rect y="520" width="1200" height="110" fill="#0f1335"/><text x="56" y="588" font-family="Archivo" font-weight="700" font-size="36" fill="#fff">${esc(line)}</text><text x="1144" y="588" text-anchor="end" font-family="Anybody Black, Anybody" font-weight="900" font-size="34" fill="#fff">CricLens</text></svg>`;
}
const png = (svg) => new Resvg(svg, { font: { fontFiles: files, loadSystemFonts: false } }).render().asPng();
const pages = [];
function page(path, { title, desc, img, ld, data }) {
  const u = SITE + path, m = `<link rel="canonical" href="${u}" /><meta property="og:type" content="website" /><meta property="og:site_name" content="CricLens" /><meta property="og:title" content="${esc(title)}" /><meta property="og:description" content="${esc(desc)}" /><meta property="og:url" content="${u}" /><meta property="og:image" content="${SITE}${img}" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta name="twitter:card" content="summary_large_image" />${data ? `<link rel="preload" href="/d/${data}" as="fetch" crossorigin />` : ""}${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}`;
  const html = tpl.replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`).replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`).replace("<!--meta-->", m).replace('<div id="root"></div>', `<div id="root"></div><noscript><h1>${esc(title)}</h1><p>${esc(desc)}</p></noscript>`);
  mkdirSync("dist" + path, { recursive: true }); writeFileSync(`dist${path === "/" ? "" : path}/index.html`, html); pages.push(u);
}
mkdirSync("dist/og", { recursive: true });
const sc = (c, t) => { const s = c.sc.filter((x) => x[0] === t).map((x) => (x[2] === 10 ? `${x[1]}` : `${x[1]}/${x[2]}${x[4] ? "d" : ""}`)); return s.length ? s : ["–"]; };
const D = (s) => new Date(s + "T12:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }), W = (x) => (x.g === "f" ? " Women" : "");
const ld = (x, start) => ({ "@context": "https://schema.org", "@type": "SportsEvent", name: `${x.teams[0].n} v ${x.teams[1].n}, ${x.no}`, sport: "Cricket", startDate: start, location: { "@type": "Place", name: x.venue, address: x.city }, competitor: x.teams.map((t) => ({ "@type": "SportsTeam", name: t.n + W(x) })) });
for (const c of ix.matches) {
  const a = sc(c, 0), b = sc(c, 1);
  writeFileSync(`dist/og/${c.id}.png`, png(card({ codes: c.teams.map((t) => t.c), a, b, split: c.win === undefined ? 50 : c.win ? 30 : 70, top: `${c.no}${W(c)}, ${c.event}`, line: c.res })));
  page(`/match/${c.id}`, { title: `${c.teams[0].n} v ${c.teams[1].n}${W(c)}, ${c.no}: ${c.res}`, desc: `${c.teams[0].c} ${a.join(" & ")}, ${c.teams[1].c} ${b.join(" & ")}. ${c.venue}, ${D(c.end)}. Full scorecard, every ball, and the whole match replayed in a minute.`, img: `/og/${c.id}.png`, data: `m/${c.id}.json`, ld: ld(c, c.date) });
}
for (const f of ix.fixtures) {
  writeFileSync(`dist/og/${f.id}.png`, png(card({ codes: f.teams.map((t) => t.c), a: [f.scores?.[0].split(" ")[0] ?? ""], b: [f.scores?.[1].split(" ")[0] ?? ""], split: 50, top: `${f.no}, ${f.event}`, line: f.result ?? `${D(f.date)}, ${f.city}` })));
  page(`/preview/${f.id}`, { title: `${f.teams[0].n} v ${f.teams[1].n}, ${f.no}${f.result ? `: ${f.result}` : " preview"}`, desc: f.result ? `${f.result} at ${f.venue}, ${f.city}, on ${D(f.date)}.` : `${D(f.date)}, ${f.venue}, ${f.city}. Head to head, form, ground record and the duels to watch.`, img: `/og/${f.id}.png`, ld: ld(f, f.start ?? f.date) });
}
const next = ix.fixtures.find((f) => !f.result) ?? ix.fixtures[0], hero = next ? `/og/${next.id}.png` : `/og/${ix.matches[0].id}.png`;
for (const s of ix.series) page(`/series/${s.id}`, { title: `${s.name}: results, scorecards and replays`, desc: `${s.m.length} match${s.m.length > 1 ? "es" : ""} with full scorecards and ball-by-ball replays.`, img: `/og/${s.m[0]}.png` });
page("/matches", { title: "Cricket results and replays | CricLens", desc: `${ix.matches.length} matches, each with a full scorecard and a ball-by-ball replay.`, img: hero });
page("/about", { title: "About CricLens: sources, method and photo credits", desc: "Where the numbers come from, how win probability is worked out and tested, and who took the photos.", img: hero });
page("/", { title: "CricLens: watch any match back, ball by ball", desc: "Replay any international cricket match in a minute. Scorecards, every ball, win probability and player records.", data: "index.json", img: hero });
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((u) => `<url><loc>${u}</loc></url>`).join("")}</urlset>`);
writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync("dist/app.html", tpl.replace("<!--meta-->", ""));
writeFileSync("dist/404.html", tpl.replace("<!--meta-->", '<meta name="robots" content="noindex" />'));
console.log(`${pages.length} pages, ${ix.matches.length + ix.fixtures.length} share images for ${SITE}`);
