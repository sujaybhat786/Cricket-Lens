#!/usr/bin/env python3
"""Build everything the site reads into public/d from the parsed archive.

  index.json      every match card, series, fixtures, build date
  m/<id>.json     one match: every ball as compact per-column strings
  f/<id>.json     fixture preview: head to head, ground record, prior duels
  p/<id>.json     one player's record across the archive
All numbers are counted from Cricsheet deliveries. Win probability is the only
modelled quantity (scripts/fit_winprob.py) and is labelled as an estimate.
"""
import datetime, json, os, pickle, re, shutil, sys
from collections import Counter, defaultdict
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from build_config import NAMES, VENUES, included
from fit_winprob import prob_first
from parse_archive import NOT_BOWLER, NOT_OUT
import lab_data as lab

OUT = os.path.join(ROOT, "public", "d")
D36 = "0123456789abcdefghijklmnopqrstuvwxyz"
KIND = {None: ".", "wides": "w", "noballs": "n", "byes": "b", "legbyes": "l", "penalty": "p"}
CODE = {"India": "IND", "Australia": "AUS", "England": "ENG", "South Africa": "SA", "New Zealand": "NZ", "West Indies": "WI", "Pakistan": "PAK",
        "Sri Lanka": "SL", "Bangladesh": "BAN", "Afghanistan": "AFG", "Ireland": "IRE", "Zimbabwe": "ZIM", "Chennai Super Kings": "CSK",
        "Delhi Capitals": "DC", "Gujarat Titans": "GT", "Kolkata Knight Riders": "KKR", "Lucknow Super Giants": "LSG", "Mumbai Indians": "MI",
        "Punjab Kings": "PBKS", "Rajasthan Royals": "RR", "Royal Challengers Bengaluru": "RCB", "Sunrisers Hyderabad": "SRH"}
PEOPLE = json.load(open(os.path.join(ROOT, "data", "people.json")))
WP = json.load(open(os.path.join(OUT, "wp.json")))
FMT = {"T20": "T20I", "ODI": "ODI", "Test": "Test"}


def slug(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")
def dump(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w") as f: json.dump(o, f, separators=(",", ":"), ensure_ascii=False)
def ordinal(n): return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"
def full(pid, cs): return re.sub(r"\s*\(.*?\)$", "", NAMES.get(pid) or PEOPLE.get(pid, {}).get("name") or cs)
def bucket(m): return "ipl" if m["league"] == "ipl" else {"T20": "t20i", "ODI": "odi"}[m["type"]] + "_" + m["gender"][0]
def series_id(m): return slug(f"{m['event'].get('name', 'series')}-{m['season']}")
def fmt_name(m): return "IPL" if m["league"] == "ipl" else FMT[m["type"]]


def result(m):
    o = m["outcome"]; w = o.get("winner"); by = o.get("by", {})
    if w:
        n = by.get("runs") or by.get("wickets"); u = "run" if "runs" in by else "wicket"
        s = f"{w} won" + (f" by {'an innings and ' if by.get('innings') else ''}{n} {u}{'s' if n != 1 else ''}" if n else "")
        return s + (" (DLS)" if o.get("method") in ("D/L", "DLS") else f" ({o['method']})" if o.get("method") else "")
    if o.get("eliminator"): return f"Tied. {o['eliminator']} won the Super Over"
    return {"draw": "Match drawn", "tie": "Match tied", "no result": "No result"}.get(o.get("result"), "No result")


def tally(inn):
    """Scorecard numbers for one innings, keyed by Cricsheet name."""
    bat, bowl = {}, {}; r = w = n = 0
    for i, (ov, s, b, ns, br, ex, k, wk, nb, bx) in enumerate(inn["balls"]):
        for x in (s, ns): bat.setdefault(x, [0, 0, 0, 0, None])
        q = bowl.setdefault(b, [0, 0, 0])
        B = bat[s]; B[0] += br; B[1] += k != "wides"; B[2] += br == 4 and not nb; B[3] += br == 6 and not nb
        q[0] += k not in ("wides", "noballs"); q[1] += br + bx
        r += br + ex; n += k not in ("wides", "noballs")
        for kd, out, _ in wk:
            if kd not in NOT_OUT: w += 1; bat.setdefault(out, [0, 0, 0, 0, None])[4] = kd
            if kd not in NOT_BOWLER: q[2] += 1
    return {"bat": bat, "bowl": bowl, "r": r, "w": w, "n": n}


def events(m, T, idx, wp):
    """Rule-based timeline. Every line restates something counted from the balls."""
    ev = []; test = m["type"] == "Test"; nm = lambda c: full(m["reg"].get(c), c)
    for ii, inn in enumerate(m["innings"]):
        if inn["super"]: continue
        rb = defaultdict(int); fb = defaultdict(int); wb = defaultdict(int); st = 0; sb = 0; last3 = []; tot = 0; wk = 0
        for i, (ov, s, b, ns, br, ex, k, ws, nbd, bx) in enumerate(inn["balls"]):
            p0 = rb[s]; rb[s] += br; fb[s] += k != "wides"; st += br + ex; sb += k != "wides"; tot += br + ex
            if p0 < 50 <= rb[s] < 100: ev.append([ii, i, "fifty", f"Fifty for {nm(s)} off {fb[s]} balls", 2])
            for h in (100, 200, 300):
                if p0 < h <= rb[s]: ev.append([ii, i, "hundred", f"{ {100: 'Hundred', 200: 'Double hundred', 300: 'Triple hundred'}[h]} for {nm(s)} off {fb[s]} balls", 6 + h // 100])
            for kd, out, fl in ws:
                if kd in NOT_OUT: continue
                wk += 1; big = rb[out]; imp = 1 + min(big, 150) / 25 + min(st, 200) / 60
                how = {"caught": "caught", "lbw": "lbw", "bowled": "bowled", "run out": "run out", "stumped": "stumped", "caught and bowled": "caught and bowled"}.get(kd, kd)
                txt = f"{nm(out)} {how}{'' if kd in NOT_BOWLER else ' by ' + nm(b) if kd in ('bowled', 'lbw', 'caught and bowled') else ' off ' + nm(b)} for {rb[out]}"
                if st >= 75: txt += f", ending a stand of {st}"
                ev.append([ii, i, "wicket", txt, imp])
                if kd not in NOT_BOWLER:
                    wb[b] += 1
                    if wb[b] == 5: ev.append([ii, i, "five", f"Five wickets for {nm(b)}", 7])
                last3.append((tot, i))
                if len(last3) >= 3 and last3[-1][0] - last3[-3][0] <= 12: ev.append([ii, i, "collapse", f"Three wickets for {last3[-1][0] - last3[-3][0]} runs", 4.5]); last3 = []
                st = sb = 0
    if wp:  # limited overs: rank by how far the ball moved the estimate
        for e in ev:
            P = wp[e[0]]; a = P[e[1] - 1] if e[1] else (P[0] if e[0] == 0 else wp[0][-1]); e.append(round(P[e[1]] - a))
        seen = {(e[0], e[1]) for e in ev}
        for ii, P in enumerate(wp):
            for i in range(1, len(P)):
                d = P[i] - P[i - 1]
                if abs(d) >= 8 and (ii, i) not in seen:
                    b = m["innings"][ii]["balls"][i]; what = {4: "Four", 6: "Six"}.get(b[4], f"{b[4] + b[5]} run{'s' if b[4] + b[5] != 1 else ''}" if b[4] + b[5] else "Dot ball")
                    ev.append([ii, i, "swing", f"{what} off {nm(b[2])}, {nm(b[1])} on strike", 1 + abs(d) / 5, round(d)])
        for e in ev: e[4] += abs(e[5]) / 4
    for e in ev: e[4] = round(e[4], 1)
    return sorted(ev, key=lambda e: (e[0], e[1]))


def story(m, T, W):
    """Up to four plain sentences about what decided the match."""
    nm = lambda c: full(m["reg"].get(c), c); out = []
    tb = max(((c, v, i) for i, t in enumerate(T) for c, v in t["bat"].items()), key=lambda x: x[1][0], default=None)
    bw = max(((c, v, i) for i, t in enumerate(T) for c, v in t["bowl"].items()), key=lambda x: (x[1][2], -x[1][1]), default=None)
    if tb and tb[1][0] >= 30: out.append(f"{nm(tb[0])} top-scored with {tb[1][0]} off {tb[1][1]} balls.")
    if bw and bw[1][2] >= 2: out.append(f"{nm(bw[0])} took the best figures, {bw[1][2]} for {bw[1][1]}.")
    best = (0, None)
    for ii, inn in enumerate(m["innings"]):
        st = 0; pair = None
        for b in inn["balls"]:
            p = frozenset((b[1], b[3]))
            if p != pair: pair, st = p, 0
            st += b[4] + b[5]
            if st > best[0]: best = (st, (pair, inn["team"]))
    if best[0] >= 60: a, b = sorted(best[1][0]); out.append(f"The biggest stand was {best[0]} between {nm(a)} and {nm(b)} for {best[1][1]}.")
    dots = [sum(x[4] + x[5] == 0 for x in i["balls"]) / max(1, len(i["balls"])) for i in m["innings"][:2]]
    if len(dots) == 2 and m["type"] != "Test" and abs(dots[0] - dots[1]) > .06:
        k = int(dots[1] > dots[0]); out.append(f"{m['innings'][k]['team']} let {dots[k]*100:.0f}% of balls go by without a run, against {dots[1-k]*100:.0f}% for {m['innings'][1-k]['team']}.")
    return out[:4]


def build_match(m, pre, ST):
    inns = m["innings"]; first = inns[0]["team"] if inns else m["teams"][0]
    teams = [first] + [t for t in m["teams"] if t != first]
    names = []
    for t in teams: names += [(p, teams.index(t)) for p in m["players"].get(t, [])]
    idx = {p: i for i, (p, _) in enumerate(names)}
    for inn in inns:
        for b in inn["balls"]:
            for p in (b[1], b[2], b[3]):
                if p not in idx: idx[p] = len(names); names.append((p, teams.index(inn["team"]) if p != b[2] else 1 - teams.index(inn["team"])))
    assert len(names) <= 36, (m["id"], len(names))
    T = [tally(i) for i in inns]; wp = None
    if m["type"] != "Test" and len(inns) >= 1 and m["outcome"].get("result") != "no result":
        M = WP[bucket(m)]; wp = []; mb = M["max"]; tg = inns[1]["target"] if len(inns) > 1 else None
        mb2 = round(float(tg["overs"]) * 6) if tg and tg.get("overs") else mb
        target = tg["runs"] if tg and tg.get("runs") else T[0]["r"] + 1
        for ii, inn in enumerate(inns[:2]):
            r = np.cumsum([b[4] + b[5] for b in inn["balls"]]); n = np.cumsum([b[6] not in ("wides", "noballs") for b in inn["balls"]])
            w = np.cumsum([sum(k[0] not in NOT_OUT for k in b[7]) for b in inn["balls"]])
            wp.append([int(round(v * 100)) for v in prob_first(M, ii, n, r, w, target, mb2 if ii else None)])
    pl = []
    for c, t in names:
        pid = m["reg"].get(c); e = {"i": pid, "n": full(pid, c), "t": t}
        e.update(lab.style(*ST, pid)); pl.append(e)
    I = []
    for ii, inn in enumerate(inns):
        B = inn["balls"]; per = []; cur = None
        for b in B:
            if b[0] != cur: per.append([b[0], 0]); cur = b[0]
            per[-1][1] += 1
        o = {"t": teams.index(inn["team"]), "o": "".join(D36[c] for _, c in per), "s": "".join(D36[idx[b[1]]] for b in B), "n": "".join(D36[idx[b[3]]] for b in B),
             "w": "".join(D36[idx[b[2]]] for b in B), "r": "".join(D36[b[4]] for b in B), "x": "".join(D36[b[5]] for b in B), "e": "".join(KIND[b[6]] for b in B),
             "W": [[i, k, idx.get(out, -1), [idx[f] if f in idx else f for f in fl]] for i, b in enumerate(B) for k, out, fl in b[7]]}
        assert [p[0] for p in per] == list(range(len(per))), (m["id"], ii, "overs not sequential")
        z = [i for i, b in enumerate(B) if b[8]];  y = [[i, b[9]] for i, b in enumerate(B) if b[6] == "noballs" and b[9] != b[5]]
        if z: o["z"] = z
        if y: o["y"] = y
        for k, v in (("dec", inn["declared"]), ("so", inn["super"])):
            if v: o[k] = 1
        if wp and ii < 2: o["p"] = wp[ii]
        if ii == 1 and inn["target"] and m["type"] != "Test": o["tg"] = [inn["target"].get("runs"), inn["target"].get("overs")]
        I.append(o)
    ev = events(m, T, idx, wp)
    no = m["event"].get("stage") or (f"{ordinal(m['event']['match_number'])} {fmt_name(m)}" if m["event"].get("match_number") and m["league"] != "ipl" else f"Match {m['event'].get('match_number', '')}" if m["league"] == "ipl" else fmt_name(m))
    base = {"id": m["id"], "type": fmt_name(m), "g": m["gender"][0], "teams": [{"n": t, "c": CODE[t]} for t in teams], "date": m["dates"][0], "end": m["dates"][-1],
            "venue": VENUES.get(m["venue"].split(",")[0], m["venue"].split(",")[0]), "city": m["city"], "event": m["event"].get("name", ""), "sid": series_id(m), "no": no, "res": result(m)}
    w = m["outcome"].get("winner") or m["outcome"].get("eliminator")
    if w: base["win"] = teams.index(w)
    if m["pom"]: base["pom"] = [{"i": m["reg"].get(p), "n": full(m["reg"].get(p), p)} for p in m["pom"]]
    card = {**base, "sc": [[teams.index(i["team"]), t["r"], t["w"], t["n"], int(i["declared"])] for i, t in zip(inns, T) if not i["super"]]}
    if wp:  # tiny win-probability trace for the card
        z = wp[0] + (wp[1] if len(wp) > 1 else []); card["sp"] = [z[round(j * (len(z) - 1) / 23)] for j in range(24)]
    det = {**base, "toss": [teams.index(m["toss"]["winner"]), m["toss"]["decision"]] if m["toss"].get("winner") else None, "pl": pl, "inn": I, "ev": ev, "story": story(m, T, W=w), "pre": pre}
    return card, det


def index_of(DOS, p, f):
    """Recent runs, balls, wickets, runs given and balls bowled in one format."""
    return lab.index_row(p, DOS[p], "")["f"].get(f, [0] * 5) if p in DOS else [0] * 5


def main():
    A = pickle.load(open(os.path.join(ROOT, "data", "cache", "archive.pkl"), "rb"))
    for d in ("m", "p", "f", "l", "t"): shutil.rmtree(os.path.join(OUT, d), ignore_errors=True)
    A.sort(key=lambda m: (m["dates"][0], m["id"])); sel = [m for m in A if included(m)]; cards = []; ST = lab.load_styles(A)
    who = {pid: c for m in A for c, pid in m["reg"].items()}; per = lambda p: {"i": p, "n": full(p, who.get(p, "?"))}
    buck = lambda m: f"test_{m['gender'][0]}" if m["type"] == "Test" else bucket(m); ven = lambda m: re.sub(r"\W", "", m["venue"].split(",")[0].lower())
    vname = lambda m: VENUES.get(m["venue"].split(",")[0], m["venue"].split(",")[0]); cd = lambda t: CODE.get(t, t[:3].upper())
    RV = lab.Rivalry(*ST, full, buck, result, ven, per); pre = {}
    for m in A:
        if included(m): pre[m["id"]] = RV.before(m, cd)
        RV.add(m)
    for m in sel:
        c, d = build_match(m, pre[m["id"]], ST); cards.append(c); dump(os.path.join(OUT, "m", m["id"] + ".json"), d)
    cards.sort(key=lambda c: (c["end"], c["id"]), reverse=True); have = {c["id"] for c in cards}

    # ------------------------------------------------ player records + duels, one pass over the archive
    want = {pid for m in sel for pid in m["reg"].values() if pid}
    rec = {p: {} for p in want}; form = defaultdict(list); duel = defaultdict(lambda: [0, 0, 0]); team = {}; cs = {}
    for m in A:
        f = fmt_name(m); reg = m["reg"]; on = m["date"] = m["dates"][0]
        for t, ps in m["players"].items():
            opp = next((x for x in m["teams"] if x != t), "")
            for p in ps:
                pid = reg.get(p)
                if pid in rec:
                    cs[pid] = p; rec[pid].setdefault(f, {"m": 0, "i": 0, "r": 0, "b": 0, "o": 0, "h": [0, 0], "50": 0, "100": 0, "4": 0, "6": 0, "bb": 0, "br": 0, "w": 0, "5": 0, "best": [0, 0]})["m"] += 1
                    if m["league"] != "ipl" or pid not in team: team[pid] = t
        ground = lambda: 0
        for inn in m["innings"]:
            if inn["super"]: continue
            t = tally(inn)
            for c, v in t["bat"].items():
                pid = reg.get(c)
                if pid not in rec: continue
                R = rec[pid].get(f)
                if not R: continue
                R["i"] += 1; R["r"] += v[0]; R["b"] += v[1]; R["o"] += v[4] is not None; R["4"] += v[2]; R["6"] += v[3]; R["50"] += 50 <= v[0] < 100; R["100"] += v[0] >= 100
                if [v[0], v[4] is None] > R["h"]: R["h"] = [v[0], v[4] is None]
                form[pid].append((on, m["id"], "bat", v[0], v[1], v[4] is None, f, CODE.get(next(x for x in m["teams"] if x != inn["team"]), "")))
            for c, v in t["bowl"].items():
                pid = reg.get(c)
                if pid not in rec or f not in rec[pid]: continue
                R = rec[pid][f]; R["bb"] += v[0]; R["br"] += v[1]; R["w"] += v[2]; R["5"] += v[2] >= 5
                if (v[2], -v[1]) > (R["best"][0], -R["best"][1]) or R["bb"] == v[0]: R["best"] = [v[2], v[1]]
                form[pid].append((on, m["id"], "bowl", v[2], v[1], v[0], f, CODE.get(inn["team"], "")))
            fam = "Test" if f == "Test" else "ODI" if f == "ODI" else "T20"
            for b in inn["balls"]:
                x, y = reg.get(b[1]), reg.get(b[2])
                if x in rec or y in rec:
                    d = duel[(fam, x, y)]; d[0] += b[4]; d[1] += b[6] != "wides"; d[2] += sum(k[0] not in NOT_BOWLER for k in b[7])
    def person(pid): return {"i": pid, "n": full(pid, cs.get(pid, "?"))}
    by = defaultdict(list)
    for (fam, x, y), d in duel.items():
        if d[1] >= {"Test": 30, "ODI": 18, "T20": 12}[fam]:
            if x in rec and y in rec: by[(x, "bat")].append((fam, y, d)); by[(y, "bowl")].append((fam, x, d))
    for pid, R in rec.items():
        f = sorted(form[pid], key=lambda z: z[0], reverse=True)
        o = {**person(pid), "team": team.get(pid, ""), "rec": R, "form": {k: [[*z[:2], *z[3:], int(z[1] in have)] for z in f if z[2] == k][:16] for k in ("bat", "bowl")}}
        o["duels"] = {k: [[fam, person(q), *d] for fam, q, d in sorted(by[(pid, k)], key=lambda z: -z[2][1])[:10]] for k in ("bat", "bowl")}
        if PEOPLE.get(pid, {}).get("dob"): o["dob"] = PEOPLE[pid]["dob"]
        o.update(lab.style(*ST, pid)); dump(os.path.join(OUT, "p", pid + ".json"), o)
    fxd = json.load(open(os.path.join(ROOT, "data", "fixtures.json"))); squad = {p for v in fxd["squads"].values() if isinstance(v, list) for p in v}
    def last_xi(f, t):
        """Latest XI in this format: from this series if it has begun, else from any opponent. Tours reuse names, so check the date."""
        ms = [m for m in A if m["gender"] == "male" and m["league"] != "ipl" and m["type"] == f["type"] and t in m["teams"] and m["dates"][0] < f["date"]]
        now = [m for m in ms if m["event"].get("name") == f["event"] and (datetime.date.fromisoformat(f["date"]) - datetime.date.fromisoformat(m["dates"][0])).days < 120]
        m = (now or ms)[-1]; return [m["reg"][p] for p in m["players"][t]], [m["dates"][0], CODE[next(x for x in m["teams"] if x != t)]]
    XI = {(f["id"], t): last_xi(f, t) for f in fxd["fixtures"] for t in f["teams"]}; squad |= {p for x, _ in XI.values() for p in x}
    DOS = lab.dossiers(A, want | squad, *ST, full, cd, per)
    for pid, o in DOS.items(): dump(os.path.join(OUT, "l", pid + ".json"), o)
    last = {}
    for m in A:
        for t, ps in m["players"].items():
            for c in ps:
                if m["league"] != "ipl" or m["reg"].get(c) not in last: last[m["reg"].get(c)] = cd(t)
    fem = {m["reg"].get(c) for m in A if m["gender"] == "female" for t in m["players"].values() for c in t}
    dump(os.path.join(OUT, "players.json"), sorted(({**lab.index_row(p, o, last.get(p, "")), **({"g": "f"} if p in fem else {})} for p, o in DOS.items() if o["f"]), key=lambda x: x["n"]))
    TM = lab.teams(A, *ST, full, cd, buck, vname)
    for k, v in TM.items(): dump(os.path.join(OUT, "t", k + ".json"), v)

    # ------------------------------------------------ fixtures
    fx = json.load(open(os.path.join(ROOT, "data", "fixtures.json"))); fixtures = []
    for f in fx["fixtures"]:
        men = [m for m in A if m["gender"] == "male" and m["league"] != "ipl" and m["type"] == f["type"]]
        if any(m["dates"][0] <= f["date"] <= m["dates"][-1] and set(m["teams"]) == set(f["teams"]) for m in men): continue  # archive has it now
        a, b = f["teams"]; both = [m for m in men if set(m["teams"]) == {a, b}]
        c = {**{k: v for k, v in f.items() if k != "teams"}, "type": FMT[f["type"]], "g": "m", "teams": [{"n": t, "c": CODE[t]} for t in (a, b)], "sid": slug(f"{f['event']}-2026-27")}
        fixtures.append(c)
        w = lambda t, ms: sum(m["outcome"].get("winner") == t for m in ms)
        core = re.sub(r"[^a-z]", "", f["venue"].lower())[:12]; at = [m for m in men if re.sub(r"[^a-z]", "", m["venue"].lower())[:12] == core and m["innings"]]
        fi = [tally(m["innings"][0])["r"] for m in at]
        xi = {}
        for t in (a, b):
            sq = fx["squads"].get(f"{f['event']}|{f['type']}|{t}")
            xi[t] = list(sq) if sq else XI[f["id"], t][0]
        fam = f["type"]; du = []
        for t, u in ((a, b), (b, a)):
            for x in xi[t]:
                for y in xi[u]:
                    d = duel.get((fam, x, y))
                    if d and d[1] >= {"Test": 40, "ODI": 24, "T20": 15}[fam]: du.append([person(x), person(y), CODE[t], CODE[u], *d])
        du.sort(key=lambda z: -(z[6] * 30 + z[5] + abs(z[4] / z[5] * 100 - {"Test": 52, "ODI": 88, "T20": 135}[fam]) * .5))
        seen = defaultdict(int); pick = []
        for z in du:
            if seen[z[0]["i"]] < 2 and seen[z[1]["i"]] < 2: pick.append(z); seen[z[0]["i"]] += 1; seen[z[1]["i"]] += 1
        fm = {CODE[t]: [[m["id"] if m["id"] in have else None, "W" if m["outcome"].get("winner") == t else "D" if m["outcome"].get("result") == "draw" else "L" if m["outcome"].get("winner") else "–",
                         CODE[next(x for x in m["teams"] if x != t)], m["dates"][0], result(m)] for m in [m for m in men if t in m["teams"]][-5:]] for t in (a, b)}
        since = "2015-01-01"; here = [m for m in at if m["dates"][0] >= since]; host = [m for m in men if a in m["teams"] and m["dates"][0] >= "2022-01-01" and b in m["teams"]]
        where = "ground" if len(here) >= 4 else "sides"; P = lab.par(here if where == "ground" else host, f["type"])
        toss = Counter(m["toss"].get("decision") for m in here if m["toss"].get("decision")); tw = sum(m["toss"].get("winner") == m["outcome"].get("winner") for m in here if m["outcome"].get("winner"))
        extra = {"b": f"{ {'T20': 't20i', 'ODI': 'odi', 'Test': 'test'}[f['type']]}_m", "v": RV.ground({"type": f["type"], "league": "", "gender": "male", "venue": f["venue"]}), "par": P and {**P, "where": where}, "toss": {"n": sum(toss.values()), "bat": toss["bat"], "won": tw},
                 "battles": sorted(RV.battles(f["type"], xi[a], xi[b], CODE[a], CODE[b], 5, True) + RV.battles(f["type"], xi[b], xi[a], CODE[b], CODE[a], 5, True), key=lambda z: -(z["o"] * 30 + z["b"])), "mx": [lab.matrix(RV, f["type"], xi[a], xi[b]), lab.matrix(RV, f["type"], xi[b], xi[a])]}
        dump(os.path.join(OUT, "f", f["id"] + ".json"), {**c, **extra, "h2h": {"n": len(both), "w": [w(a, both), w(b, both)], "since": both[0]["dates"][0][:4] if both else None,
             "last": [{"id": m["id"] if m["id"] in have else None, "date": m["dates"][0], "res": result(m), "city": m["city"]} for m in both[-5:]][::-1]},
             "ground": {"n": len(at), "avg": round(sum(fi) / len(fi)) if fi else None, "first": sum(bool(m["outcome"].get("winner")) and m["outcome"]["winner"] == m["innings"][0]["team"] for m in at), "since": at[0]["dates"][0][:4] if at else None},
             "form": fm, "squad": {CODE[t]: [{**per(p), **lab.style(*ST, p), "s": index_of(DOS, p, f["type"])} for p in xi[t]] for t in (a, b)}, "from": {CODE[t]: XI[f["id"], t][1] for t in (a, b)}, "announced": f"{f['event']}|{f['type']}|{a}" in fx["squads"]})

    # Leaders over the internationals on the site, men and women separately.
    L = {g: {"runs": defaultdict(lambda: [0, 0, 0]), "wkts": defaultdict(lambda: [0, 0, 0]), "sixes": defaultdict(lambda: [0, 0, 0])} for g in ("male", "female")}
    for m in sel:
        if m["league"] == "ipl": continue
        for inn in m["innings"]:
            if inn["super"]: continue
            t = tally(inn); G = L[m["gender"]]; oth = next(x for x in m["teams"] if x != inn["team"])
            for c, v in t["bat"].items():
                p = m["reg"].get(c)
                if p: a = G["runs"][(p, inn["team"])]; a[0] += v[0]; a[1] += v[1]; a[2] += v[4] is not None; z = G["sixes"][(p, inn["team"])]; z[0] += v[3]; z[1] += v[1]
            for c, v in t["bowl"].items():
                p = m["reg"].get(c)
                if p: a = G["wkts"][(p, oth)]; a[0] += v[2]; a[1] += v[1]; a[2] += v[0]
    def lead(G, k):
        sub = {"runs": lambda a: f"average {a[0]/a[2]:.0f}" if a[2] else "never out", "wkts": lambda a: f"average {a[1]/a[0]:.0f}" if a[0] else "", "sixes": lambda a: f"one every {a[1]/a[0]:.0f} balls" if a[0] else ""}[k]
        return [{**person(p), "team": CODE[t], "v": a[0], "sub": sub(a)} for (p, t), a in sorted(G[k].items(), key=lambda z: (-z[1][0], z[1][1]))[:6]]
    leaders = {g[0]: {k: lead(L[g], k) for k in ("runs", "wkts", "sixes")} for g in L}

    S = {}
    for c in cards:
        s = S.setdefault(c["sid"], {"id": c["sid"], "name": c["event"], "g": c["g"], "teams": {}, "from": c["date"], "to": c["end"], "m": []})
        s["m"].append(c["id"]); s["from"] = min(s["from"], c["date"]); s["to"] = max(s["to"], c["end"])
        for t in c["teams"]: s["teams"][t["c"]] = t["n"]
    dump(os.path.join(OUT, "index.json"), {"built": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "latest": cards[0]["end"],
         "archive": {"matches": len(A), "balls": sum(len(i["balls"]) for m in A for i in m["innings"])}, "matches": cards, "series": list(S.values()), "fixtures": fixtures, "leaders": leaders})
    print(len(cards), "matches,", len(rec), "players,", len(fixtures), "fixtures,", len(S), "series")


if __name__ == "__main__":
    main()
