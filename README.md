# Silly Point

Watch any match back, ball by ball. Match Lab, scorecards, Player Lab, Team Lab and match previews for international cricket and the IPL, built on [Cricsheet](https://cricsheet.org) data.

## Run it

```bash
npm install
npm run dev
```

Node 22.12 or newer. The built data is in the repo, so nothing else is needed.

| Command | What it does |
|---|---|
| `npm run build` | Type-check, bundle, then write a real HTML page and share image for every match |
| `npm run check` | Recount every match against its official result, compare the two win-probability implementations, run the live-score tests |
| `npm run data` | Download the latest matches and rebuild all data (about 2 minutes; Python 3.9+ with numpy and scipy; ffmpeg and cwebp too if you keep the photo step) |

## New matches

GitHub does this by itself every day at 23:17 UTC (`.github/workflows/daily.yml`): it fetches Cricsheet, rebuilds, runs every check and publishes only if all of them pass. If one fails, the site stays as it was and GitHub emails the repository owner. To run it now: Actions, Daily data update, Run workflow. By hand: `npm run data -- --no-photos`, `npm run check`, commit, push.

Cricsheet publishes most matches within a day or two. Fixtures and previews are still kept by hand in `data/fixtures.json`; a fixture turns into a full match page once its data arrives. `scripts/build_config.py` sets which matches get a page.

## Live scores

One endpoint, `currentMatches`, from [CricketData.org](https://cricketdata.org/pricing/). Their terms require a paid plan for commercial use; the smallest (S, 2,000 calls a day) is enough. The key is a Cloudflare secret called `CRICKET_API_KEY` and never reaches the browser or this repo. Without it the site works and says live scores are coming.

The whole site shares one poller (`LiveScores` in `server/worker.mjs`), so calls do not grow with visitors. It asks only while someone is watching, at most every 45 seconds during play, and spreads what is left of the day's calls so they never run out. After changing plan, the new limit is picked up at midnight UTC at the latest. It has been tested against sample responses only: check it with the real key before relying on it.

## Hosting

Cloudflare Workers, set up by `wrangler.jsonc`. Build command `npm run build`, deploy command `npx wrangler deploy`. Pages are static files, which Cloudflare serves free and without a limit. Only `/api/live` runs code: the free plan covers 100,000 of those requests a day, and the paid plan is $5 a month.

The public address is `homepage` in `package.json` (or the `SITE_URL` variable). Shared links, share images and the sitemap use it. After each deploy, `npm run smoke` checks the real site. Visits are counted by Cloudflare Web Analytics (dashboard, Web analytics), which Cloudflare adds to the pages itself; the security rules in `public/_headers` allow it and the About page tells visitors.

## Where things are

```
scripts/parse_archive.py    Cricsheet zips -> one cached file
scripts/fit_winprob.py      fits and tests the win-probability model
scripts/fetch_people.py     full names and freely licensed photos, matched by player id
scripts/fetch_styles.py     batting hand and bowling type, from Wikipedia
scripts/lab_data.py         player, team and preview data for the Labs
scripts/build_site_data.py  everything under public/d
scripts/prerender.mjs       per-match HTML, share images, sitemap
server/                     live scores: worker.mjs answers /api/live, live-core.mjs does the thinking
src/site/                   the site: pages, scoreboard, scorecard (name in brand.ts)
src/labs/                   Match Lab, Player Lab, Team Lab, reports and scouting desk
src/viz/                    the charts
data/portraits/             player photos, not used or deployed at the moment
```

## Honest numbers

Everything on match pages is counted from recorded deliveries except win probability, which is an estimate and is labelled as one. Tests show the run lead instead, because a draw is always possible. Wagon wheels and pitch maps are modelled from the bowling type, batting hand and what happened, and are marked as modelled everywhere: open data has no ball tracking.

This dataset is made available under the Open Data Commons Attribution License: http://opendatacommons.org/licenses/by/1.0/. Flags are from flag-icons (MIT); the full-width ones in `public/flags/wide` are from hjnilsson/country-flags (public domain). Batting and bowling styles are from Wikipedia (CC BY-SA).
