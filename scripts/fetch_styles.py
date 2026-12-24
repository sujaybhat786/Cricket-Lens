#!/usr/bin/env python3
"""Batting hand and bowling style for everyone who matters in the archive.

Cricsheet id -> ESPNcricinfo number (register) -> Wikidata item (P2697) -> English
Wikipedia article -> the cricketer infobox's `batting` and `bowling` lines. Matched
by id throughout. Resumable: results accumulate in data/styles.json.
"""
import csv, json, os, pickle, re, subprocess, sys, time
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, "data", "styles.json")
UA = "SillyPointBuild/1.0 (static cricket statistics site build script)"


def api(url, data):
    cmd = ["curl", "-sSf", "-m", "60", "-A", UA, "-H", "Accept: application/sparql-results+json, application/json;q=0.9"]
    for k, v in data.items(): cmd += ["--data-urlencode", f"{k}={v}"]
    for wait in (5, 15, 40, 0):
        r = subprocess.run(cmd + [url], capture_output=True)
        if r.returncode == 0: time.sleep(.4); return json.loads(r.stdout)
        if not wait: raise RuntimeError(r.stderr.decode()[:200])
        time.sleep(wait)


def hand(t):
    t = t.lower(); return "L" if "left" in t else "R" if "right" in t else None


def style(t):
    """RF fast / RM medium / LF / LM, OB off, LB leg, SLA left orthodox, LWS left wrist."""
    # "[[Fast bowling|medium]]" means medium: keep what the reader sees, not the link target
    # Several types listed: the first is the main one.
    t = re.split(r"<br|\|(?=\s*\[*(?:right|left|slow))", re.sub(r"^\{\{\w+\|", "", re.sub(r"^(?:spin bowling|types of bowlers in cricket)\|", "", t.strip().lower())))[0]
    shown = re.sub(r"(right|left)([- ]arm)\s+[^|]*\|", r"\1\2 ", re.sub(r"[\[\]]", "", t.lower()))
    if shown != t.lower() and re.search(r"fast|medium|spin|break|orthodox|leg|off|seam|wrist", shown): t = shown
    t = re.sub(r"[\[\]|{}]", " ", t.lower()); left = bool(re.search(r"left|slow left", t))
    if re.search(r"unorthodox|wrist|chinaman", t) and left: return "LWS"
    if re.search(r"orthodox", t) or (left and re.search(r"spin", t)): return "SLA"
    if re.search(r"leg|googl", t): return "LB"
    if re.search(r"off", t): return "OB"
    if re.search(r"fast|quick", t) and not re.search(r"medium[- ]fast", t): return "LF" if left else "RF"
    if re.search(r"medium|seam", t): return "LM" if left else "RM"
    return None


def main():
    A = pickle.load(open(os.path.join(ROOT, "data", "cache", "archive.pkl"), "rb")); n = Counter(); sys.path.insert(0, os.path.join(ROOT, "scripts"))
    from build_config import included
    for m in A:
        inc = included(m)
        for ps in m["players"].values():
            for p in ps: n[m["reg"][p]] += 1000 if inc else 0
        for i in m["innings"]:
            for b in i["balls"]: n[m["reg"].get(b[1])] += 1; n[m["reg"].get(b[2])] += 1
    want = {p for p, c in n.items() if p and c >= 90}
    S = json.load(open(OUT)) if os.path.exists(OUT) else {}
    reg = {r["identifier"]: r for r in csv.DictReader(open(os.path.join(ROOT, "data", "archive", "people.csv")))}
    todo = {}
    for p in want - set(S):
        for c in ("key_cricinfo", "key_cricinfo_2"):
            if reg.get(p, {}).get(c): todo[reg[p][c]] = p
    ids = sorted(todo); print(len(want), "wanted,", len(ids), "ids to look up", flush=True); title = {}
    for i in range(0, len(ids), 150):
        q = 'SELECT ?c ?t WHERE { VALUES ?c {%s} ?i wdt:P2697 ?c. ?a schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?t. }' % " ".join(f'"{x}"' for x in ids[i:i + 150])
        for b in api("https://query.wikidata.org/sparql", {"query": q})["results"]["bindings"]: title[b["t"]["value"]] = todo[b["c"]["value"]]
    T = sorted(title); print(len(T), "articles", flush=True)
    for i in range(0, len(T), 50):
        r = api("https://en.wikipedia.org/w/api.php", {"action": "query", "format": "json", "prop": "revisions", "rvprop": "content", "rvslots": "main", "rvsection": "0", "titles": "|".join(T[i:i + 50])})
        for p in r["query"]["pages"].values():
            if "revisions" not in p or p["title"] not in title: continue
            x = p["revisions"][0]["slots"]["main"]["*"]; g = lambda k: (re.search(r"\|\s*" + k + r"[^\S\n]*=[^\S\n]*([^\n]*)", x) or [None, ""])[1]
            S[title[p["title"]]] = {"bat": hand(g("batting")), "bowl": style(g("bowling")), "raw": re.sub(r"[\[\]]", "", g("bowling"))[:60]}
        json.dump(S, open(OUT, "w"), indent=0, sort_keys=True, ensure_ascii=False)
    inc = {p for p, c in n.items() if c >= 1000}
    print(f"{len(S)} known; players on the site: {sum(bool(S.get(p, {}).get('bat')) for p in inc)}/{len(inc)} with a hand", flush=True)
    print("unparsed:", Counter(v["raw"] for v in S.values() if v["raw"] and not v["bowl"]).most_common(12))


if __name__ == "__main__":
    main()
