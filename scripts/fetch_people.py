#!/usr/bin/env python3
"""Full names and freely licensed photos for every player on the site.

Cricsheet register id -> ESPNcricinfo player number (register column) -> Wikidata
item with that number (P2697) -> its Wikimedia Commons image (P18). Matching is by
id, never by name. Images whose licence is not free, or forbids derivatives, are
skipped. Writes data/people.json; originals land in data/photos/orig.
"""
import csv, html, json, os, pickle, re, subprocess, sys, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "CricLensBuild/1.0 (static cricket statistics site build script)"
ORIG = os.path.join(ROOT, "data", "photos", "orig")


def curl(url, data=None, out=None):
    cmd = ["curl", "-sSf", "-m", "50", "--retry", "3", "--retry-delay", "2", "-A", UA, "-H", "Accept: application/sparql-results+json, application/json;q=0.9, */*;q=0.5"]
    for k, v in (data or {}).items(): cmd += ["--data-urlencode", f"{k}={v}"]
    if out: cmd += ["-o", out]
    for wait in (6, 15, 30, 0):  # Wikimedia throttles bursts; back off rather than hammer
        r = subprocess.run(cmd + [url], capture_output=True)
        if not (r.returncode and b"429" in r.stderr and wait): break
        time.sleep(wait)
    if r.returncode: raise RuntimeError(r.stderr.decode()[:200])
    return r.stdout


def strip(s): return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def main():
    sys.path.insert(0, os.path.join(ROOT, "scripts"))
    from build_config import included
    A = pickle.load(open(os.path.join(ROOT, "data", "cache", "archive.pkl"), "rb"))
    want = {}
    for m in A:
        if included(m):
            for n, pid in m["reg"].items(): want[pid] = n
    OUT = os.path.join(ROOT, "data", "people.json"); names_only = "--names" in sys.argv; old = json.load(open(OUT)) if names_only else {}
    if names_only: want = {p: n for p, n in want.items() if p not in old}  # the daily run: only people we have not met
    reg = {r["identifier"]: r for r in csv.DictReader(open(os.path.join(ROOT, "data", "archive", "people.csv")))}
    ci = {}
    for pid in want:
        for c in ("key_cricinfo", "key_cricinfo_2", "key_cricinfo_3"):
            if reg.get(pid, {}).get(c): ci[reg[pid][c]] = pid
    print(len(want), "players,", len(ci), "ids")
    ids = sorted(ci); W = {}

    def sparql(chunk):
        q = ('SELECT ?c ?i ?iLabel ?img ?dob WHERE { VALUES ?c {%s} ?i wdt:P2697 ?c. OPTIONAL{?i wdt:P18 ?img} OPTIONAL{?i wdt:P569 ?dob} '
             'SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }') % " ".join(f'"{x}"' for x in chunk)
        return json.loads(curl("https://query.wikidata.org/sparql", {"query": q}))["results"]["bindings"]
    with ThreadPoolExecutor(3) as ex:
        for rows in ex.map(sparql, [ids[i:i + 120] for i in range(0, len(ids), 120)]):
            for b in rows:
                pid = ci[b["c"]["value"]]; d = W.setdefault(pid, {"q": b["i"]["value"].split("/")[-1]})
                lab = b["iLabel"]["value"]
                if not re.fullmatch(r"Q\d+", lab): d["name"] = lab
                if "dob" in b: d["dob"] = b["dob"]["value"][:10]
                if "img" in b: d["file"] = urllib.parse.unquote(b["img"]["value"].split("/")[-1]).replace("_", " ")
    if names_only:
        for pid, n in want.items(): old[pid] = {**{k: v for k, v in W.get(pid, {}).items() if k != "file"}, "cs": n}
        json.dump(old, open(OUT, "w"), indent=0, ensure_ascii=False, sort_keys=True); print(len(want), "new names"); return
    files = {d["file"]: pid for pid, d in W.items() if "file" in d}; fl = sorted(files); info = {}

    def commons(chunk, width=960):
        r = json.loads(curl("https://commons.wikimedia.org/w/api.php", {"action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url|size|extmetadata",
            "iiurlwidth": str(width), "titles": "|".join("File:" + f for f in chunk)}))
        norm = {n["to"]: n["from"] for n in r["query"].get("normalized", [])}
        return [(norm.get(p["title"], p["title"])[5:], p["imageinfo"][0]) for p in r["query"]["pages"].values() if "imageinfo" in p]
    with ThreadPoolExecutor(1) as ex:
        for rows in ex.map(commons, [fl[i:i + 40] for i in range(0, len(fl), 40)]): info.update(rows)
    # Below 960px wide the API hands back the original, which Commons rate-limits; ask for the 500px rendition.
    small = [f for f, ii in info.items() if ii["width"] <= 960]
    for i in range(0, len(small), 40): info.update(commons(small[i:i + 40], 500))
    os.makedirs(ORIG, exist_ok=True); jobs = []
    for f, ii in info.items():
        x = {k: strip(v.get("value") if isinstance(v.get("value"), str) else "") for k, v in ii["extmetadata"].items()}
        lic = x.get("LicenseShortName", ""); pid = files.get(f)
        free = re.match(r"(cc0|cc by|cc-by|public domain|pd|godl|ogl)", lic.lower()) and "nd" not in re.split(r"[ -]", lic.lower()) and "nc" not in re.split(r"[ -]", lic.lower())
        if not pid or not free: continue
        W[pid]["credit"] = {"by": (x.get("Artist") or x.get("Credit") or "Unknown author")[:120], "lic": lic, "url": ii["descriptionurl"], "licUrl": x.get("LicenseUrl", "")}
        jobs.append((ii.get("thumburl") or ii["url"], os.path.join(ORIG, pid + ".img")))

    def dl(j):
        if os.path.exists(j[1]) and os.path.getsize(j[1]) > 1000: return True
        try: time.sleep(0.6); curl(j[0], out=j[1]); return True
        except Exception as e: print("  photo failed", os.path.basename(j[1]), str(e)[:80]); return False
    with ThreadPoolExecutor(2) as ex: ok = sum(ex.map(dl, jobs))
    for pid, n in want.items(): W.setdefault(pid, {}); W[pid]["cs"] = n
    json.dump(W, open(OUT, "w"), indent=0, ensure_ascii=False, sort_keys=True)
    print("wikidata", sum("q" in d for d in W.values()), "| with image", len(files), "| free licence", len(jobs), "| downloaded", ok)


if __name__ == "__main__":
    main()
