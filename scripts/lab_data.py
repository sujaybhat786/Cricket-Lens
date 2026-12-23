"""Data for the Labs: player dossiers, team profiles, pre-match reports, match-ups.

Called by build_site_data.py. Everything here is counted from deliveries. The only
modelled things in the Labs (shot direction, where a ball pitched) are worked out in
the browser by src/data/model.ts and labelled there; nothing modelled is stored.
"""
import json, os
from collections import Counter, defaultdict
from parse_archive import NOT_BOWLER, NOT_OUT

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACE, SPIN = {"RF", "RM", "LF", "LM"}, {"OB", "LB", "SLA", "LWS"}
# Phase boundaries in overs. Tests use the new-ball cycle. Mirrored in src/data/format.ts.
CUTS = {"T20": (6, 16), "ODI": (10, 40), "Test": (20, 80)}
KIND = {None: ".", "wides": "w", "noballs": "n", "byes": "b", "legbyes": "l", "penalty": "p"}
D36 = "0123456789abcdefghijklmnopqrstuvwxyz"
CAP = 1200          # most recent balls kept per player, format and discipline
TEAM_SINCE = "2025-01-01"
legal = lambda b: b[6] not in ("wides", "noballs")
two = lambda n: D36[n // 36] + D36[n % 36]
fam = lambda m: m["type"]                                   # T20 covers T20Is and the IPL
phase = lambda f, ov: 1 + (ov >= CUTS[f][0]) + (ov >= CUTS[f][1])


def load_styles(A):
    """Hand and bowling type by player id: Wikipedia first, then the old hand-kept list (marked uncertain)."""
    S = {k: {"h": v["bat"], "b": v["bowl"]} for k, v in json.load(open(os.path.join(ROOT, "data", "styles.json"))).items()}
    old = json.load(open(os.path.join(ROOT, "scripts", "players_meta.json")))["players"]; keep = set()
    for m in A:
        for c, pid in m["reg"].items():
            if c in old and pid and m["league"] == "ipl":
                s = S.setdefault(pid, {"h": None, "b": None})
                if not s["h"]: s["h"] = old[c].get("bat"); s["u"] = 1
                if not s["b"] and old[c].get("bowl"): s["b"] = old[c]["bowl"]; s["u"] = 1
        for i in m["innings"]:                               # a stumping is proof of keeping wicket
            for b in i["balls"]:
                for k, _, fl in b[7]:
                    if k == "stumped" and fl: keep.add(m["reg"].get(fl[0]))
    return S, keep


def style(S, keep, pid):
    s = S.get(pid, {}); o = {}
    if s.get("h"): o["h"] = s["h"]
    if s.get("b"): o["b"] = s["b"]
    if pid in keep: o["w"] = 1
    if s.get("u") or not s.get("h"): o["u"] = 1
    return o


def dossiers(A, want, S, keep, full, code, person):
    """Every wanted player's most recent balls, batting and bowling, by format."""
    P = {p: defaultdict(lambda: {"bat": [], "bowl": []}) for p in want}; seen = {}
    for m in reversed(A):
        f, reg = fam(m), m["reg"]
        for ii, inn in enumerate(m["innings"]):
            if inn["super"]: continue
            opp = next(x for x in m["teams"] if x != inn["team"]); rows = defaultdict(list); ov = k = -1
            for b in inn["balls"]:
                k = k + 1 if b[0] == ov else 0; ov = b[0]
                x, y = reg.get(b[1]), reg.get(b[2])
                for c, q in ((b[1], b[3]), (b[3], b[1])): seen.setdefault(reg.get(c), c)
                seen.setdefault(y, b[2])
                if x in P: rows[(x, "bat")].append((b, k, y))
                if y in P: rows[(y, "bowl")].append((b, k, x))
            how = {}
            for b in inn["balls"]:
                for kd, out, _ in b[7]:
                    if kd not in NOT_OUT: how[reg.get(out)] = (kd, b[0])
            for (p, d), r in rows.items():
                L = P[p][f][d]
                if sum(len(z[1]) for z in L) < CAP:
                    L.append(((m["id"], m["dates"][0], code(opp), ii, how.get(p) if d == "bat" else None), r))
    out = {}
    for p, F in P.items():
        o = {}
        for f, D in F.items():
            e = {}
            for d, L in D.items():
                n = sum(len(z[1]) for z in L)
                if n < 6: continue
                ids = {}; q = {"I": [], "o": "", "q": "", "k": "", "r": "", "x": "", "e": "", "W": []}; i = 0
                for (mid, date, opp, ii, hw), rows in L:
                    q["I"].append([mid, date, opp, ii, len(rows), *(hw or ())])
                    for b, k, z in rows:
                        j = ids.setdefault(z, len(ids)); q["o"] += two(b[0]); q["q"] += two(j); q["k"] += D36[min(k, 35)]; q["r"] += D36[b[4]]; q["x"] += D36[b[5]]; q["e"] += KIND[b[6]]
                        for kd, who, _ in b[7]:
                            if (d == "bowl" and kd not in NOT_BOWLER) or (d == "bat" and seen.get(p) and kd not in NOT_OUT and who == b[1]): q["W"].append([i, kd])
                        i += 1
                q["O"] = [[full(z, seen.get(z, "?")), (S.get(z, {}).get("b" if d == "bat" else "h") or "")] for z in ids]
                e[d] = q
            if e: o[f] = e
        out[p] = {**person(p), **style(S, keep, p), "f": o}
    return out


def index_row(p, doc, team):
    """One line for the Player Lab search list."""
    o = {"i": p, "n": doc["n"], "t": team, **{k: doc[k] for k in "hbwu" if k in doc}, "f": {}}
    for f, e in doc["f"].items():
        a, b = e.get("bat"), e.get("bowl"); r = [0] * 5
        if a: r[0] = sum(int(c, 36) for c in a["r"]); r[1] = sum(c != "w" for c in a["e"])
        if b: r[2] = len(b["W"]); r[3] = sum(int(c, 36) for c in b["r"]) + sum(int(x, 36) for x, k in zip(b["x"], b["e"]) if k in "wn"); r[4] = sum(c not in "wn" for c in b["e"])
        o["f"][f] = r
    return o


def teams(A, S, keep, full, code, bucket, venue):
    """Team Lab: one file per competition, holding every side's phases, squad and grounds."""
    out = {}
    for key in ("t20i_m", "odi_m", "test_m", "ipl", "t20i_f", "odi_f", "test_f"):
        since = "2026-01-01" if key == "ipl" else TEAM_SINCE if key[-1] == "m" else "2024-01-01"
        ms = [m for m in A if bucket(m) == key and m["dates"][0] >= since and m["innings"]]
        if not ms: continue
        f = fam(ms[0]); T = {}; comp = {p: [0, 0] for p in (1, 2, 3)}; acc = defaultdict(lambda: [0, 0]); V = {}
        blank = lambda: {"r": 0, "b": 0, "w": 0, "br": 0, "bb": 0, "n": 0, "sq": 0, "p": [[0, 0, 0] for _ in range(3)]}
        for m in ms:
            for t in m["teams"]:
                q = T.setdefault(t, {"n": t, "c": code(t), "m": [], "won": 0, "bat": [[0, 0, 0] for _ in range(3)], "bowl": [[0, 0, 0] for _ in range(3)], "ct": 0, "ro": 0, "sq": defaultdict(blank)})
                w = m["outcome"].get("winner") or m["outcome"].get("eliminator"); q["won"] += w == t
                q["m"].append([m["id"], m["dates"][0], code(next(x for x in m["teams"] if x != t)), 1 if w == t else 0 if w else -1])
                for c in m["players"].get(t, []): q["sq"][m["reg"].get(c)]["n"] += 1; q["sq"][m["reg"].get(c)]["cs"] = c
            v = V.setdefault(venue(m), {"n": venue(m), "c": m["city"], "m": 0, "f": [], "ch": [0, 0], "s": [0, 0, 0], "p": [0, 0, 0]}); v["m"] += 1
            if m["outcome"].get("winner") and len(m["innings"]) > 1 and f != "Test": v["ch"][0] += m["outcome"]["winner"] == m["innings"][1]["team"]; v["ch"][1] += 1
            for ii, inn in enumerate(m["innings"]):
                if inn["super"]: continue
                a = T[inn["team"]]; z = T[next(x for x in m["teams"] if x != inn["team"])]; tot = 0; faced = Counter()
                for b in inn["balls"]:
                    ph = phase(f, b[0]) - 1; lg = legal(b); rt = b[4] + b[5]; tot += rt; x, y = m["reg"].get(b[1]), m["reg"].get(b[2]); wk = sum(k[0] not in NOT_BOWLER for k in b[7]); con = b[4] + b[9]
                    for q, r, w in ((a["bat"], rt, sum(k[0] not in NOT_OUT for k in b[7])), (z["bowl"], rt, wk)): q[ph][0] += r; q[ph][1] += lg; q[ph][2] += w
                    comp[ph + 1][0] += rt; comp[ph + 1][1] += lg
                    s = a["sq"][x]; s["r"] += b[4]; s["b"] += b[6] != "wides"; s.setdefault("cs", b[1])
                    s = z["sq"][y]; s["br"] += con; s["bb"] += lg; s["w"] += wk; s["p"][ph][0] += con; s["p"][ph][1] += lg; s.setdefault("cs", b[2])
                    kd = S.get(y, {}).get("b"); g = "s" if kd in SPIN else "p" if kd in PACE else None
                    if g: v[g][0] += con; v[g][1] += lg; v[g][2] += wk
                    j = min(3, faced[x] // {"T20": 10, "ODI": 20, "Test": 30}[f]); acc[j][0] += b[4]; acc[j][1] += b[6] != "wides"; faced[x] += b[6] != "wides"
                    for k in b[7]: z["ct"] += k[0] in ("caught", "caught and bowled"); z["ro"] += k[0] == "run out"
                if ii == 0 and (len(inn["balls"]) > 100 or f != "Test"): v["f"].append(tot)
        for q in T.values():
            sq = sorted((i for i in q["sq"].items() if i[0]), key=lambda i: -(i[1]["n"] * 5 + i[1]["r"] + i[1]["w"] * 25))[:26]
            q["sq"] = [{"i": p, "n": full(p, s["cs"]), **style(S, keep, p), "m": s["n"], "bat": [s["r"], s["b"]], "bowl": [s["br"], s["bb"], s["w"]], "p": [z[:2] for z in s["p"]]} for p, s in sq]
        out[key] = {"key": key, "f": f, "since": min(m["dates"][0] for m in ms), "n": len(ms), "comp": [comp[p] for p in (1, 2, 3)], "acc": [acc[j] for j in range(4)],
                    "teams": sorted(T.values(), key=lambda q: -len(q["m"])), "venues": sorted(({**v, "f": round(sum(v["f"]) / len(v["f"])) if v["f"] else None} for v in V.values()), key=lambda v: -v["m"])[:14]}
    return out


class Rivalry:
    """Walks the archive in date order so a match only ever sees what came before it."""
    def __init__(s, S, keep, full, bucket, result, venue, person):
        s.S, s.keep, s.full, s.bucket, s.result, s.venue, s.person = S, keep, full, bucket, result, venue, person
        s.duel = {}; s.h = defaultdict(list); s.v = defaultdict(list)

    def ground(s, m):
        P = s.v[(s.bucket(m), s.venue(m))]
        if not P: return None
        f = [x["first"] for x in P if x["first"]]; ch = [x["chase"] for x in P if x["chase"] is not None]; e = lambda k: (lambda r, b: [round(6 * r / b, 2) if b else None, b])(sum(x[k][0] for x in P), sum(x[k][1] for x in P))
        return {"m": len(P), "avg": round(sum(f) / len(f)) if f else None, "ch": round(100 * sum(ch) / len(ch)) if ch else None, "spin": e("s"), "pace": e("p"), "since": P[0]["d"][:4]}

    def battles(s, f, X, Y, cx, cy, n, seq=False):
        lim = {"Test": 24, "ODI": 14, "T20": 9}[f]; base = {"Test": 52, "ODI": 88, "T20": 135}[f]; out = []; used = Counter()
        for x in X:
            for y in Y:
                d = s.duel.get((f, x, y))
                if d and d[1] >= lim: out.append((d[2] * 30 + d[1] + abs(d[0] / d[1] * 100 - base) * .4, x, y, d))
        res = []
        for _, x, y, d in sorted(out, key=lambda z: -z[0]):
            if used[x] < 2 and used[y] < 2 and len(res) < n:
                used[x] += 1; used[y] += 1
                res.append({"x": {**s.person(x), **style(s.S, s.keep, x)}, "y": {**s.person(y), **style(s.S, s.keep, y)}, "cx": cx, "cy": cy, "r": d[0], "b": d[1], "o": d[2], "m": d[3], **({"s": d[4][-90:]} if seq else {})})
        return res

    def before(s, m, code):
        """Head to head, ground and battles as they stood on the morning of the match."""
        a, b = m["teams"]; H = s.h[(s.bucket(m), frozenset((a, b)))]; ids = lambda t: [m["reg"].get(c) for c in m["players"].get(t, [])]
        w = lambda t: sum(x["w"] == t for x in H)
        B = s.battles(fam(m), ids(a), ids(b), code(a), code(b), 3) + s.battles(fam(m), ids(b), ids(a), code(b), code(a), 3)
        return {"h": {"n": len(H), "w": {code(a): w(a), code(b): w(b)}, "since": H[0]["d"][:4] if H else None, "last": [[x["id"], x["d"], x["r"]] for x in H[-5:]][::-1]}, "v": s.ground(m), "b": sorted(B, key=lambda z: -(z["o"] * 30 + z["b"]))[:4]}

    def add(s, m):
        f = fam(m); o = m["outcome"]; first = chase = None; sp, pc = [0, 0], [0, 0]; met = set()
        for ii, inn in enumerate(m["innings"]):
            if inn["super"]: continue
            tot = 0
            for b in inn["balls"]:
                x, y = m["reg"].get(b[1]), m["reg"].get(b[2]); tot += b[4] + b[5]; k = s.S.get(y, {}).get("b"); g = sp if k in SPIN else pc if k in PACE else None
                if g is not None: g[0] += b[4] + b[9]; g[1] += legal(b)
                d = s.duel.setdefault((f, x, y), [0, 0, 0, 0, ""]); w = sum(z[0] not in NOT_BOWLER for z in b[7]); d[0] += b[4]; d[1] += b[6] != "wides"; d[2] += w
                if b[6] != "wides": d[4] = (d[4] + ("W" if w else D36[b[4]]))[-90:]
                if (x, y) not in met: met.add((x, y)); d[3] += 1
            if ii == 0: first = tot
        if o.get("winner") and len(m["innings"]) > 1 and f != "Test": chase = o["winner"] == m["innings"][1]["team"]
        s.h[(s.bucket(m), frozenset(m["teams"]))].append({"id": m["id"], "d": m["dates"][0], "r": s.result(m), "w": o.get("winner") or o.get("eliminator")})
        s.v[(s.bucket(m), s.venue(m))].append({"d": m["dates"][0], "first": first, "chase": chase, "s": sp, "p": pc})


def par(ms, f):
    """How first innings have unfolded: runs after each over, 25th, 50th and 75th percentile, won and lost."""
    n = {"T20": 20, "ODI": 50, "Test": 120}[f]; W = []
    for m in ms:
        if not m["innings"] or (m["outcome"].get("result") == "no result"): continue
        inn = m["innings"][0]; c = []; t = 0; i = 0; B = inn["balls"]
        for o in range(n):
            while i < len(B) and B[i][0] == o: t += B[i][4] + B[i][5]; i += 1
            c.append(t)
        W.append((c, m["outcome"].get("winner") == inn["team"]))
    if len(W) < 3: return None
    pc = lambda L, q: sorted(L)[min(len(L) - 1, int(q * len(L)))]
    return {"n": len(W), "lo": [pc([w[0][o] for w in W], .25) for o in range(n)], "mid": [pc([w[0][o] for w in W], .5) for o in range(n)], "hi": [pc([w[0][o] for w in W], .75) for o in range(n)],
            "tot": sorted([[w[0][-1], int(w[1])] for w in W])}


def matrix(R, f, X, Y):
    """Batters down, bowlers across: [runs, balls, outs] for every pair that has met."""
    g = {(x, y): R.duel[(f, x, y)] for x in X for y in Y if (f, x, y) in R.duel}
    bx = sorted(X, key=lambda x: -sum(d[1] for k, d in g.items() if k[0] == x))[:9]; by = sorted(Y, key=lambda y: -sum(d[1] for k, d in g.items() if k[1] == y))[:8]
    bx = [x for x in bx if any((x, y) in g for y in by)]; by = [y for y in by if any((x, y) in g for x in bx)]
    return {"x": bx, "y": by, "c": [[(g[(x, y)][:3] if (x, y) in g else 0) for y in by] for x in bx]}
