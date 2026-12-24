// After `vite build`: one HTML file and one share image per match, fixture and series,
// so links unfurl with the real score in WhatsApp, X and search. The app then takes over.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import wawoff2 from "wawoff2";
import { FLAGS, kit } from "../src/site/teams.ts";
import { BRAND } from "../src/site/brand.ts";

const SITE = (process.env.SITE_URL || process.env.URL || JSON.parse(readFileSync("package.json", "utf8")).homepage).replace(/\/$/, "");
const J = (p) => JSON.parse(readFileSync(p, "utf8")), ix = J("dist/d/index.json"), fonts = readdirSync("dist/assets").filter((f) => /^(red-hat-display-latin-wght|archivo-latin-wght)-normal/.test(f)).map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`).join(""),
  tpl = readFileSync("dist/index.html", "utf8").replace("<!--meta-->", fonts + "<!--meta-->");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const font = async (p) => Buffer.from(await wawoff2.decompress(readFileSync(`node_modules/@fontsource/${p}.woff2`)));
mkdirSync("node_modules/.cache/og", { recursive: true });
const files = []; // one at a time: the decompressor reuses its memory between calls
for (const p of ["red-hat-display/files/red-hat-display-latin-900-normal", "archivo/files/archivo-latin-700-normal"]) { const f = `node_modules/.cache/og/${p.split("/")[2]}.ttf`; if (!existsSync(f)) writeFileSync(f, await font(p)); files.push(f); }

/** Black card, a whole flag on each side, shaded towards the middle, scores in neon. */
const cloth = (c, x) => { const wide = `public/flags/wide/${c}.svg`, f = existsSync(wide) ? wide : `public/flags/${c}.svg`; if (!FLAGS.has(c)) return `<rect x="${x}" y="126" width="600" height="364" fill="${kit(c).fill}"/>`; const svg = readFileSync(f, "utf8"), [, , vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number), w = Math.min(600, (400 * vw) / vh), h = (w * vh) / vw; return `<image x="${x ? 1200 - w : 0}" y="${308 - h / 2}" width="${w}" height="${h}" href="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"/>`; };
const LOGO = readFileSync("public/logo.svg", "utf8").replace(/^<svg[^>]*>|<\/svg>$/g, "").replace(/<style>.*?<\/style>/, "").replaceAll('class="ink"', 'fill="#f2fff8"').replaceAll('class="g1"', 'fill="#00ff88"').replaceAll('class="g2"', 'fill="#00b565"').replace(/class="(seam|gap)"/g, 'stroke="#050807"');
function card({ codes, a, b, win, top, line }) {
  const T = (s, X, t, on) => s.map((v, i) => `<text x="${X}" y="${s.length > 1 ? 342 + i * 104 : 402}" text-anchor="${t}" font-family="Red Hat Display Black, Red Hat Display" font-weight="900" font-size="${s.length > 1 ? 92 : v.length > 5 ? 108 : 138}" fill="${on ? "#00ff88" : "#f2fff8"}" stroke="#020403" stroke-width="8" paint-order="stroke" stroke-linejoin="round">${esc(v)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="630"><defs><linearGradient id="l"><stop offset=".1" stop-color="#020403" stop-opacity="0"/><stop offset=".5" stop-color="#020403" stop-opacity=".42"/><stop offset="1" stop-color="#020403" stop-opacity=".78"/></linearGradient><linearGradient id="r" x1="1" x2="0"><stop offset=".1" stop-color="#020403" stop-opacity="0"/><stop offset=".5" stop-color="#020403" stop-opacity=".42"/><stop offset="1" stop-color="#020403" stop-opacity=".78"/></linearGradient><clipPath id="p"><rect width="600" height="520"/></clipPath><clipPath id="q"><rect x="600" width="600" height="520"/></clipPath></defs><rect width="1200" height="630" fill="#020403"/>
    <g clip-path="url(#p)">${cloth(codes[0], 0)}<rect width="600" height="520" fill="url(#l)"/></g><g clip-path="url(#q)">${cloth(codes[1], 600)}<rect x="600" width="600" height="520" fill="url(#r)"/></g><rect x="598" y="110" width="4" height="380" fill="#00ff88"/>
    <text x="56" y="62" font-family="Archivo" font-weight="700" font-size="30" fill="#f2fff8">${esc(top)}</text><text x="568" y="228" text-anchor="end" font-family="Red Hat Display Black, Red Hat Display" font-weight="900" font-size="60" fill="#f2fff8" stroke="#020403" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${codes[0]}</text><text x="632" y="228" font-family="Red Hat Display Black, Red Hat Display" font-weight="900" font-size="60" fill="#f2fff8" stroke="#020403" stroke-width="7" paint-order="stroke" stroke-linejoin="round">${codes[1]}</text>${T(a, 568, "end", win === 0)}${T(b, 632, "start", win === 1)}
    <rect y="520" width="1200" height="110" fill="#050807"/><text x="56" y="588" font-family="Archivo" font-weight="700" font-size="${line.length > 44 ? 29 : 36}" fill="#f2fff8">${esc(line)}</text><svg x="924" y="544" width="220" height="55" viewBox="250 160 1516 380">${LOGO}</svg></svg>`;
}
const png = (svg) => new Resvg(svg, { font: { fontFiles: files, loadSystemFonts: false } }).render().asPng();
const pages = [];
/** Every address is its own file, so hosts need no rewrite rules and unknown addresses get a true 404. `of`: the main page this one is a part of. */
function page(path, { title, desc, img, ld, data, of }) {
  const u = SITE + (of ?? path), m = `<link rel="canonical" href="${u}" /><meta property="og:type" content="website" /><meta property="og:site_name" content="${BRAND}" /><meta property="og:title" content="${esc(title)}" /><meta property="og:description" content="${esc(desc)}" /><meta property="og:url" content="${u}" /><meta property="og:image" content="${SITE}${img}" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta name="twitter:card" content="summary_large_image" />${data ? `<link rel="preload" href="/d/${data}" as="fetch" crossorigin />` : ""}${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}`;
  const html = tpl.replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>`).replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`).replace("<!--meta-->", m).replace('<div id="root"></div>', `<div id="root"></div><noscript><h1>${esc(title)}</h1><p>${esc(desc)}</p></noscript>`);
  const f = `dist${path === "/" ? "/index" : path}.html`; mkdirSync(f.slice(0, f.lastIndexOf("/")), { recursive: true }); writeFileSync(f, html); if (!of) pages.push(u);
}
mkdirSync("dist/og", { recursive: true });
const sc = (c, t) => { const s = c.sc.filter((x) => x[0] === t).map((x) => (x[2] === 10 ? `${x[1]}` : `${x[1]}/${x[2]}${x[4] ? "d" : ""}`)); return s.length ? s : ["–"]; };
const D = (s) => new Date(s + "T12:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }), W = (x) => (x.g === "f" ? " Women" : "");
const ld = (x, start) => ({ "@context": "https://schema.org", "@type": "SportsEvent", name: `${x.teams[0].n} v ${x.teams[1].n}, ${x.no}`, sport: "Cricket", startDate: start, location: { "@type": "Place", name: x.venue, address: x.city }, competitor: x.teams.map((t) => ({ "@type": "SportsTeam", name: t.n + W(x) })) });
for (const c of ix.matches) {
  const a = sc(c, 0), b = sc(c, 1);
  writeFileSync(`dist/og/${c.id}.png`, png(card({ codes: c.teams.map((t) => t.c), a, b, win: c.win, top: `${c.no}${W(c)}, ${c.event}`, line: c.res })));
  const p = { title: `${c.teams[0].n} v ${c.teams[1].n}${W(c)}, ${c.no}: ${c.res}`, desc: `${c.teams[0].c} ${a.join(" & ")}, ${c.teams[1].c} ${b.join(" & ")}. ${c.venue}, ${D(c.end)}. Match Lab, wagon wheels, pitch maps, full scorecard and every ball.`, img: `/og/${c.id}.png`, data: `m/${c.id}.json`, ld: ld(c, c.date) };
  page(`/match/${c.id}`, p);
  for (const [t, n] of [["scorecard", "Scorecard"], ["players", "Player Lab"], ["teams", "Team Lab"]]) page(`/match/${c.id}/${t}`, { ...p, title: `${n}: ${p.title}`, ld: undefined, of: `/match/${c.id}` });
}
for (const f of ix.fixtures) {
  writeFileSync(`dist/og/${f.id}.png`, png(card({ codes: f.teams.map((t) => t.c), a: [f.scores?.[0].split(" ")[0] ?? ""], b: [f.scores?.[1].split(" ")[0] ?? ""], top: `${f.no}, ${f.event}`, line: f.result ?? `${D(f.date)}, ${f.city}` })));
  page(`/preview/${f.id}`, { title: `${f.teams[0].n} v ${f.teams[1].n}, ${f.no}${f.result ? `: ${f.result}` : " preview"}`, desc: f.result ? `${f.result} at ${f.venue}, ${f.city}, on ${D(f.date)}.` : `${D(f.date)}, ${f.venue}, ${f.city}. Head to head, form, every matchup, wagon wheels, pitch maps and what a good score looks like.`, img: `/og/${f.id}.png`, ld: ld(f, f.start ?? f.date) });
}
const next = ix.fixtures.find((f) => !f.result) ?? ix.fixtures[0], hero = next ? `/og/${next.id}.png` : `/og/${ix.matches[0].id}.png`;
for (const s of ix.series) page(`/series/${s.id}`, { title: `${s.name}: results, scorecards and replays`, desc: `${s.m.length} match${s.m.length > 1 ? "es" : ""} with full scorecards and ball-by-ball replays.`, img: `/og/${s.m[0]}.png` });
page("/matches", { title: `Cricket results and replays | ${BRAND}`, desc: `${ix.matches.length} matches, each with a full scorecard and a ball-by-ball replay.`, img: hero });
page("/schedule", { title: `Cricket schedule: what's coming up | ${BRAND}`, desc: "The next internationals, with start times in your own time zone and a preview for each.", img: hero });
page("/series", { title: `Every series | ${BRAND}`, desc: `${ix.series.length} series and tours, with results, scorecards and replays.`, img: hero });
page("/players", { title: `Player Lab | ${BRAND}`, desc: "Search for a player to see where they score, how they get out and who troubles them.", img: hero });
page("/teams", { title: `Team Lab | ${BRAND}`, desc: "Pick a side to see its strengths, its record and the grounds that suit it.", img: hero });
page("/stats", { title: `Most runs, wickets and sixes | ${BRAND}`, desc: "The leading run scorers, wicket takers and six hitters in internationals since 1 October 2026.", img: hero });
page("/about", { title: `About ${BRAND}: sources and method`, desc: "Where the numbers come from, how win probability is worked out and tested, and which charts are modelled.", img: hero });
page("/", { title: `${BRAND}: every match, taken apart ball by ball`, desc: "Every ball of every match, taken apart: wagon wheels, pitch maps, matchups and win probability for India v Sri Lanka, Australia v New Zealand, South Africa v England and more.", data: "index.json", img: hero });
writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${SITE}/sitemap.xml\n`);
page("/labs", { title: `Match Lab: pick any match | ${BRAND}`, desc: `${ix.matches.length} matches to take apart ball by ball: replays, wagon wheels, pitch maps and who won each battle.`, img: hero });
page("/live", { title: `Live cricket scores | ${BRAND}`, desc: "The score, run rate, win chance and scorecard of every international being played, updated by itself.", img: hero }); // /live/* is served from this too, see public/_redirects
const n = (x) => x.toLocaleString("en-GB");
for (const f of readdirSync("public/d/p")) {
  const p = JSON.parse(readFileSync(`public/d/p/${f}`, "utf8")), F = ["Test", "ODI", "T20I", "IPL"].filter((k) => p.rec[k]), sum = (k) => F.reduce((a, x) => a + p.rec[x][k], 0), bowls = sum("bb") > sum("b") * 1.2;
  page(`/player/${p.i}`, { title: `${p.n}, ${p.team}: record, form and duels | ${BRAND}`, desc: `${p.n} in our ball-by-ball records: ${F.map((k) => (bowls ? `${n(p.rec[k].w)} ${k} wickets` : `${n(p.rec[k].r)} ${k} runs`)).join(", ")}. Recent form and head-to-head duels.`, img: hero, data: `p/${f}` });
}
const icon = readFileSync("public/icon.svg", "utf8"), full = icon.replace('rx="15"', ""), size = (svg, w) => new Resvg(svg, { fitTo: { mode: "width", value: w } }).render().asPng();
writeFileSync("dist/apple-touch-icon.png", size(full, 180)); writeFileSync("dist/icon-192.png", size(full, 192)); writeFileSync("dist/icon-512.png", size(full, 512));
writeFileSync("dist/site.webmanifest", JSON.stringify({ name: BRAND, short_name: BRAND, start_url: "/", display: "standalone", background_color: "#050807", theme_color: "#050807", icons: [192, 512].map((w) => ({ src: `/icon-${w}.png`, sizes: `${w}x${w}`, type: "image/png", purpose: "any" })) }));
writeFileSync("dist/404.html", tpl.replace("<!--meta-->", '<meta name="robots" content="noindex" />'));
writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((u) => `<url><loc>${u}</loc></url>`).join("")}</urlset>`);
console.log(`${pages.length} pages, ${ix.matches.length + ix.fixtures.length} share images for ${SITE}`);
