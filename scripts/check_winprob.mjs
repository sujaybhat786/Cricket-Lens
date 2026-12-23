// The browser's win-probability port must agree with the Python that built the data.
import { readFileSync, readdirSync } from "node:fs";
import { probFirst } from "../src/site/winprob.ts";
const J = (p) => JSON.parse(readFileSync(p, "utf8")), M = J("public/d/wp.json"); let n = 0, worst = 0;
for (const f of readdirSync("public/d/m")) {
  const m = J("public/d/m/" + f), b = m.type === "Test" ? null : M[m.type === "IPL" ? "ipl" : `${m.type === "ODI" ? "odi" : "t20i"}_${m.g}`]; if (!b) continue;
  const total = (q) => [...q.r].reduce((s, c, i) => s + parseInt(c, 36) + parseInt(q.x[i], 36), 0);
  m.inn.slice(0, 2).forEach((q, ii) => { if (!q.p) return; let r = 0, w = 0, l = 0; const W = new Map(); q.W.forEach((x) => { if (!["retired hurt", "retired not out"].includes(x[1])) W.set(x[0], (W.get(x[0]) ?? 0) + 1); });
    q.p.forEach((p, i) => { r += parseInt(q.r[i], 36) + parseInt(q.x[i], 36); w += W.get(i) ?? 0; l += "wn".includes(q.e[i]) ? 0 : 1; const v = probFirst(b, ii === 1, l, r, w, q.tg?.[0] ?? total(m.inn[0]) + 1, ii && q.tg?.[1] ? Math.round(q.tg[1] * 6) : undefined) * 100; worst = Math.max(worst, Math.abs(v - p)); n++; }); });
}
console.log(`${n} balls compared, largest difference ${worst.toFixed(2)} points`); process.exit(worst > 0.6 ? 1 : 0);
