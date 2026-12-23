#!/usr/bin/env python3
"""Fit limited-overs win probability from the archive and validate it out of sample.

Runs still to come follow the Duckworth-Lewis shape
    Z(u, w) = F(w) * (1 - exp(-b*u / F(w)))        u = balls left, w = wickets down
fitted to first innings. A logistic layer turns the expected margin into a
probability. Parameters go to public/d/wp.json so the browser can run the same
model on live scores.

Train: up to the end of 2025. Test: 2026. The published file is refitted on everything.
Tests are not modelled: draws make a two-way probability wrong, so Test pages show the lead.
"""
import json, os, pickle
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.optimize import least_squares, minimize

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUCKETS = {  # name: (leagues, type, gender, max balls, first season used)
    "odi_m": (("odis",), "ODI", "male", 300, "2022"), "t20i_m": (("t20is",), "T20", "male", 120, "2023"),
    "ipl": (("ipl",), "T20", "male", 120, "2024"), "odi_f": (("odis",), "ODI", "female", 300, "2017"),
    "t20i_f": (("t20is",), "T20", "female", 120, "2019"),
}
NOT_OUT = {"retired hurt", "retired not out"}


def states(m, maxb):
    """(innings, balls bowled, runs, wickets, target, final total, first side won) per ball."""
    if m["outcome"].get("method") or not m["outcome"].get("winner") or len(m["innings"]) < 2: return None
    tgt = (m["innings"][1]["target"] or {})
    if tgt.get("overs", maxb / 6) != maxb / 6: return None
    won = m["outcome"]["winner"] == m["innings"][0]["team"]; out = []
    total = sum(b[4] + b[5] for b in m["innings"][0]["balls"])
    for ii in (0, 1):
        r = w = n = 0; step = 3 if maxb == 120 else 6
        fin = sum(b[4] + b[5] for b in m["innings"][ii]["balls"])
        for b in m["innings"][ii]["balls"]:
            r += b[4] + b[5]; n += b[6] not in ("wides", "noballs"); w += sum(k[0] not in NOT_OUT for k in b[7])
            if n % step == 0 and n <= maxb and w < 10: out.append((ii, n, r, w, total + 1, fin, won))
    return out


def Z(p, u, w):
    F = np.cumprod(np.concatenate([[p[0]], p[2:11]]))[np.clip(w, 0, 9).astype(int)]
    return F * (1 - np.exp(-p[1] * u / F))


def sd(q, u): return np.sqrt(np.maximum(q[0] * u + q[1] * u * u, 1e-6)) + 1.0
def sig(x): return 1 / (1 + np.exp(-np.clip(x, -30, 30)))


def fit(rows, maxb):
    a = np.array(rows, float); f = a[a[:, 0] == 0]; c = a[a[:, 0] == 1]
    u, w, rem = maxb - f[:, 1], f[:, 3], f[:, 5] - f[:, 2]
    p = least_squares(lambda p: Z(p, u, w) - rem, [maxb * 1.9, 1.4] + [.9] * 9, loss="soft_l1", f_scale=25,
                      bounds=([50, .3] + [.3] * 9, [1500, 4] + [1] * 9)).x
    e2 = (Z(p, u, w) - rem) ** 2
    q = least_squares(lambda q: sd(q, u) ** 2 - e2, [2, .02], loss="soft_l1", f_scale=400, bounds=([0.05, 0], [40, 2])).x
    par = float(Z(p, np.array([maxb]), np.array([0]))[0]); s0 = float(sd(q, np.array([maxb]))[0])
    x1 = (f[:, 2] + Z(p, u, w) - par) / s0; pr = f[:, 1] / maxb; y1 = f[:, 6]
    nll = lambda t, y: np.mean(np.logaddexp(0, t) - y * t)
    b1 = minimize(lambda b: nll(b[0] + x1 * (b[1] + b[2] * pr), y1), [0, 1, .5]).x
    uc = maxb - c[:, 1]; need = c[:, 4] - c[:, 2]; k = (need > 0) & (uc > 0); c, uc, need = c[k], uc[k], need[k]
    z = (Z(p, uc, c[:, 3]) - need) / sd(q, uc); y2 = 1 - c[:, 6]; g = uc / maxb
    b2 = minimize(lambda b: nll(b[0] + b[3] * g + z * (b[1] + b[2] * g), y2), [0, 1.5, 0, 0]).x
    return {"max": maxb, "p": p.tolist(), "q": q.tolist(), "par": par, "s0": s0, "b1": b1.tolist(), "b2": b2.tolist()}


def prob_first(M, ii, n, r, w, target, maxb=None):
    """P(side batting first wins). Vectorised; the JS port in src/lib/winprob.ts must match."""
    p, q, mb = np.array(M["p"]), np.array(M["q"]), M["max"]
    ii, n, r, w, target = map(lambda v: np.asarray(v, float), (ii, n, r, w, target))
    u = np.maximum((maxb or mb) - n, 0)
    first = sig(M["b1"][0] + (r + Z(p, u, w) * (w < 10) - M["par"]) / M["s0"] * (M["b1"][1] + M["b1"][2] * n / mb))
    need = target - r; g = u / mb; z = (Z(p, u, w) - need) / sd(q, u)
    chase = sig(M["b2"][0] + M["b2"][3] * g + z * (M["b2"][1] + M["b2"][2] * g))
    chase = np.where(need <= 0, 1, np.where((u <= 0) | (w >= 10), np.where(need == 1, .5, 0), chase))
    return np.where(ii == 0, first, 1 - chase)


def run(job):
    name, ms = job; maxb = BUCKETS[name][3]
    S = [(m["dates"][0], states(m, maxb)) for m in ms]; S = [s for s in S if s[1]]
    tr = [r for d, s in S if d < "2026" for r in s]; te = [s for d, s in S if d >= "2026"]
    M = fit(tr, maxb); T = np.array([r for s in te for r in s], float)
    pr = prob_first(M, *T[:, :5].T); y = T[:, 6]
    rep = {"trainMatches": sum(d < "2026" for d, _ in S), "testMatches": len(te), "brier": float(np.mean((pr - y) ** 2)),
           "accuracy": float(np.mean((pr > .5) == y)), "calibration": []}
    for lo in np.arange(0, 1, .2):
        k = (pr >= lo) & (pr < lo + .2 + (lo > .7))
        if k.sum() > 50: rep["calibration"].append([round(float(pr[k].mean()), 3), round(float(y[k].mean()), 3), int(k.sum())])
    full = fit([r for _, s in S for r in s], maxb); full["report"] = rep
    return name, full


def main():
    A = pickle.load(open(os.path.join(ROOT, "data", "cache", "archive.pkl"), "rb"))
    jobs = [(n, [m for m in A if m["league"] in L and m["type"] == t and m["gender"] == g and m["dates"][0] >= y])
            for n, (L, t, g, _, y) in BUCKETS.items()]
    with ProcessPoolExecutor(5) as ex: out = dict(ex.map(run, jobs))
    os.makedirs(os.path.join(ROOT, "public", "d"), exist_ok=True)
    rnd = lambda o: {k: rnd(v) for k, v in o.items()} if isinstance(o, dict) else [rnd(v) for v in o] if isinstance(o, list) else round(o, 5) if isinstance(o, float) else o
    json.dump(rnd(out), open(os.path.join(ROOT, "public", "d", "wp.json"), "w"), separators=(",", ":"))
    for n, M in out.items():
        r = M["report"]; print(f"{n:7} par {M['par']:.0f} train {r['trainMatches']} test {r['testMatches']} brier {r['brier']:.3f} acc {r['accuracy']:.2f}", r["calibration"])


if __name__ == "__main__":
    main()
