#!/usr/bin/env python3
"""Parse the Cricsheet zips in data/archive once into a compact pickle.

Every later step (win-probability fit, player records, match bundles) reads the
pickle, so the ~7,000-file parse happens once per refresh.

Usage: python3 scripts/parse_archive.py
"""
import json, os, pickle, sys, time, zipfile
from concurrent.futures import ProcessPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVE = os.path.join(ROOT, "data", "archive")
CACHE = os.path.join(ROOT, "data", "cache", "archive.pkl")
FULL_MEMBERS = {"India", "Australia", "England", "South Africa", "New Zealand", "West Indies",
                "Pakistan", "Sri Lanka", "Bangladesh", "Afghanistan", "Ireland", "Zimbabwe"}
# Dismissals not credited to the bowler.
NOT_BOWLER = {"run out", "retired hurt", "retired not out", "retired out", "obstructing the field", "timed out"}
# Batter leaves but no wicket falls.
NOT_OUT = {"retired hurt", "retired not out"}


def compact(mid, m, league):
    info = m["info"]
    reg = info["registry"]["people"]
    innings = []
    for inn in m["innings"]:
        balls = []
        for ov in inn.get("overs", []):
            for d in ov["deliveries"]:
                r = d["runs"]; ex = d.get("extras", {})
                kind = next((k for k in ("wides", "noballs", "byes", "legbyes", "penalty") if k in ex), None)
                balls.append((ov["over"], d["batter"], d["bowler"], d["non_striker"], r["batter"], r["extras"], kind,
                              [(w["kind"], w["player_out"], [f.get("name", "") for f in w.get("fielders", [])])
                               for w in d.get("wickets", [])], bool(r.get("non_boundary")),
                              ex.get("wides", 0) + ex.get("noballs", 0)))
        innings.append({"team": inn["team"], "balls": balls, "declared": inn.get("declared", False),
                        "forfeited": inn.get("forfeited", False), "super": inn.get("super_over", False),
                        "target": inn.get("target"), "pre": inn.get("penalty_runs", {})})
    return {"id": mid, "league": league, "type": info["match_type"], "gender": info["gender"],
            "teams": info["teams"], "dates": info["dates"], "venue": info.get("venue", ""), "city": info.get("city", ""),
            "event": info.get("event", {}), "season": str(info.get("season", "")), "toss": info.get("toss", {}),
            "outcome": info.get("outcome", {}), "pom": info.get("player_of_match", []),
            "players": info["players"], "reg": {p: reg.get(p) for ps in info["players"].values() for p in ps},
            "overs": info.get("overs"), "innings": innings}


def work(job):
    path, league, names = job
    out = []
    with zipfile.ZipFile(path) as z:
        for n in names:
            m = json.loads(z.read(n))
            if league == "ipl" or all(t in FULL_MEMBERS for t in m["info"]["teams"]):
                out.append(compact(os.path.basename(n)[:-5], m, league))
    return out


def main():
    t = time.time(); jobs = []
    for lg, zn in (("tests", "tests_json.zip"), ("odis", "odis_json.zip"), ("t20is", "t20s_json.zip"), ("ipl", "ipl_json.zip")):
        p = os.path.join(ARCHIVE, zn)
        names = [n for n in zipfile.ZipFile(p).namelist() if n.endswith(".json")]
        jobs += [(p, lg, names[i:i + 250]) for i in range(0, len(names), 250)]
    with ProcessPoolExecutor(max_workers=max(2, (os.cpu_count() or 4) - 2)) as ex:
        seen = {}
        for part in ex.map(work, jobs):
            for m in part: seen[m["id"]] = m
    ms = sorted(seen.values(), key=lambda m: (m["dates"][0], m["id"]))
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    with open(CACHE, "wb") as f: pickle.dump(ms, f, protocol=5)
    print(f"{len(ms)} matches, {sum(len(i['balls']) for m in ms for i in m['innings']):,} deliveries, {time.time()-t:.0f}s")


if __name__ == "__main__":
    main()
