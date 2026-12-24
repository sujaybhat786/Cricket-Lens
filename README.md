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

## Adding new matches

Cricsheet publishes most matches within a day or two. Run `npm run data`, then `npm run check`, then commit and push. A fixture turns into a full match page by itself once its data arrives. Fixtures are kept by hand in `data/fixtures.json`. `scripts/build_config.py` sets which matches get a page.

## Live scores

Off until a key is set. Get a paid key from [CricketData.org](https://cricketdata.org/pricing/) (their terms require a paid plan for commercial use), set `CRICKET_API_KEY` in the host's environment settings, and redeploy. The Live section then appears.

The key never reaches the browser. The CDN caches each response for 30 seconds, so upstream calls depend on the clock and not on the number of visitors. The code is tested against sample responses only; check it with a real key before relying on it.

## Hosting

The site is static files plus one small function. Build command `npm run build`, output folder `dist`, Node 22. It runs on Cloudflare Pages (static traffic is free and unmetered) or Netlify (metered: the free plan pauses the site when its monthly credits run out).

Set `SITE_URL` to the public address, for example `https://example.com`, so shared links, share images and the sitemap point to it. Every page is its own HTML file, so no rewrite rules are needed apart from live matches.

After each deploy, run `npm run smoke -- https://your-address`. It checks pages, share images, headers, data and 404s on the real site.

## Where things are

```
scripts/parse_archive.py    Cricsheet zips -> one cached file
scripts/fit_winprob.py      fits and tests the win-probability model
scripts/fetch_people.py     full names and freely licensed photos, matched by player id
scripts/fetch_styles.py     batting hand and bowling type, from Wikipedia
scripts/lab_data.py         player, team and preview data for the Labs
scripts/build_site_data.py  everything under public/d
scripts/prerender.mjs       per-match HTML, share images, sitemap
server/live-core.mjs        live-score adapter (Netlify and Cloudflare wrappers call it)
src/site/                   the site: pages, scoreboard, scorecard (name in brand.ts)
src/labs/                   Match Lab, Player Lab, Team Lab, reports and scouting desk
src/viz/                    the charts
data/portraits/             player photos, not used or deployed at the moment
```

## Honest numbers

Everything on match pages is counted from recorded deliveries except win probability, which is an estimate and is labelled as one. Tests show the run lead instead, because a draw is always possible. Wagon wheels and pitch maps are modelled from the bowling type, batting hand and what happened, and are marked as modelled everywhere: open data has no ball tracking.

This dataset is made available under the Open Data Commons Attribution License: http://opendatacommons.org/licenses/by/1.0/. Flags are from flag-icons (MIT); the full-width ones in `public/flags/wide` are from hjnilsson/country-flags (public domain). Batting and bowling styles are from Wikipedia (CC BY-SA).
