#!/usr/bin/env python3
"""Independent checks on public/d: decode every bundle and recount it.

1. Official margin (runs / wickets / innings) equals the margin counted from the balls.
2. Chase targets, wickets <= 10, legal-ball counts and index scores agree.
3. Win probability ends on the side that won.
"""
import glob, json, os, re, sys
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "d")
idx = {c["id"]: c for c in json.load(open(R + "/index.json"))["matches"]}
bad = []; n = 0; margins = 0
v36 = lambda c: int(c, 36)
for f in glob.glob(R + "/m/*.json"):
    m = json.load(open(f)); n += 1; sc = []
    for i in m["inn"]:
        L = len(i["r"]); cols = [i[k] for k in "snwrxe"]
        if len({len(c) for c in cols}) != 1 or sum(map(v36, i["o"])) != L: bad.append((m["id"], "column length"))
        if max(map(v36, i["s"] + i["n"] + i["w"])) >= len(m["pl"]): bad.append((m["id"], "player index"))
        runs = sum(map(v36, i["r"])) + sum(map(v36, i["x"])); w = sum(x[1] not in ("retired hurt", "retired not out") for x in i["W"])
        legal = sum(c not in "wn" for c in i["e"])
        if w > 10: bad.append((m["id"], "wickets", w))
        if any(m["pl"][v36(a)]["t"] != i["t"] or m["pl"][v36(b)]["t"] == i["t"] for a, b in set(zip(i["s"], i["w"]))): bad.append((m["id"], "batter/bowler on wrong side"))
        if not i.get("so"): sc.append((i["t"], runs, w, legal, bool(i.get("dec"))))
    if [list(s[:4]) for s in sc] != [s[:4] for s in idx[m["id"]]["sc"]]: bad.append((m["id"], "index mismatch"))
    r = m["res"]; tot = [sum(s[1] for s in sc if s[0] == t) for t in (0, 1)]
    g = re.search(r"won by (an innings and )?(\d+) (run|wicket)", r)
    if g and "DLS" not in r:
        margins += 1; d = int(g[2]); W = m["win"]
        if g[3] == "run" and tot[W] - tot[1 - W] != d: bad.append((m["id"], r, tot))
        if g[3] == "wicket" and (10 - sc[-1][2] != d or tot[W] <= tot[1 - W]): bad.append((m["id"], r, sc[-1]))
    if "p" in m["inn"][-1] and "win" in m and not any(i.get("so") for i in m["inn"]):
        end = m["inn"][-1]["p"][-1]
        if (end > 50) != (m["win"] == 0) and "DLS" not in r: bad.append((m["id"], "win prob ends", end, r))
print(f"{n} matches decoded, {margins} official margins reproduced, {len(bad)} problems"); [print("  ", b) for b in bad]
sys.exit(bool(bad))
