#!/usr/bin/env python3
"""Bring the site's data up to date. Run this, look at the output, commit, push.

Steps: download Cricsheet -> parse -> fit win probability -> names, photos and playing styles -> build -> check.
Stops at the first failure, so a bad download never replaces good data.
Options: --no-download reuse data/archive, --no-photos skip Wikimedia.
"""
import os, platform, subprocess, sys, zipfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); AR = os.path.join(ROOT, "data", "archive")


def get(u, f):
    tmp = os.path.join(AR, f + ".part"); subprocess.run(["curl", "-sSfL", "-m", "280", "--retry", "3", "-o", tmp, u], check=True)
    if f.endswith(".zip") and zipfile.ZipFile(tmp).testzip(): raise SystemExit(f"{f} is damaged")
    os.replace(tmp, os.path.join(AR, f))


def step(*c): print("\n>", *c, flush=True); subprocess.run(c, check=True, cwd=ROOT, env={**os.environ, "OPENBLAS_NUM_THREADS": "2"})


os.makedirs(AR, exist_ok=True); py = sys.executable
if "--no-download" not in sys.argv:
    with ThreadPoolExecutor(5) as ex: list(ex.map(lambda a: get(*a), [(f"https://cricsheet.org/downloads/{n}_json.zip", f"{n}_json.zip") for n in ("tests", "odis", "t20s", "ipl")] + [("https://cricsheet.org/register/people.csv", "people.csv")]))
step(py, "scripts/parse_archive.py"); step(py, "scripts/fit_winprob.py")
if "--no-photos" not in sys.argv:
    step(py, "scripts/fetch_people.py")
    if platform.system() == "Darwin": step("./scripts/crop_photos.sh")
step(py, "scripts/fetch_styles.py"); step(py, "scripts/build_site_data.py"); step(py, "scripts/check_data.py"); step("node", "--experimental-strip-types", "scripts/check_winprob.mjs")
print("\nData is up to date. Check it with `npm run dev`, then commit and push.")
