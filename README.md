# Adult Swim Guide

A live program guide ("[as] guide") for all **13 Adult Swim 24/7 stream channels** — plus free **XMLTV EPG feeds** you can plug into Plex, Jellyfin, or any IPTV / DVR software.

**Live site:** <https://adult-swim-guide.vercel.app>

> **Disclaimer:** this is an unofficial fan project. It is not affiliated with or endorsed by Adult Swim, Williams Street, or Warner Bros. Discovery. It does not host or stream any video — schedule data is read from the public adultswim.com stream pages, and episode metadata comes from [TVMaze](https://www.tvmaze.com).

## What it does

- **Now playing / up next** for every Adult Swim 24/7 channel, refreshed automatically.
- **Full schedule view** per channel (next 6, 12 or 24 hours).
- **XMLTV guide feeds** with show posters, episode descriptions, and `SxxExx` episode numbers — Plex and Jellyfin friendly.
- **Break bumpers** — schedule gaps longer than 2 minutes are filled with playful "commercial break" entries.
- **Data only, no video.** The Watch live buttons open the official streams on adultswim.com.
- Schedule data is re-fetched from adultswim.com about every **30 minutes**; the web UI polls for changes every minute while open.

## Channels

| Channel | Slug | Category | XMLTV feed |
| --- | --- | --- | --- |
| Rick and Morty | `rick-and-morty` | Animation | `/epg/rick-and-morty.xml` |
| Aqua Teen Hunger Force | `aqua-teen-hunger-force` | Animation | `/epg/aqua-teen-hunger-force.xml` |
| The Venture Bros | `the-venture-bros` | Animation | `/epg/the-venture-bros.xml` |
| Off the Air | `off-the-air-smalls` | Variety | `/epg/off-the-air-smalls.xml` |
| Metalocalypse | `metalocalypse` | Animation | `/epg/metalocalypse.xml` |
| Primal | `primal` | Animation | `/epg/primal.xml` |
| Robot Chicken | `robot-chicken` | Animation | `/epg/robot-chicken.xml` |
| Samurai Jack | `samurai-jack` | Animation | `/epg/samurai-jack.xml` |
| The Eric Andre Show | `the-eric-andre-show` | Talk Show | `/epg/the-eric-andre-show.xml` |
| Channel 5 | `channel-5` | Variety | `/epg/channel-5.xml` |
| Infomercials | `infomercials` | Comedy | `/epg/infomercials.xml` |
| Black Jesus | `black-jesus` | Comedy | `/epg/black-jesus.xml` |
| Your Pretty Face Is Going to Hell | `your-pretty-face-is-going-to-hell` | Comedy | `/epg/your-pretty-face-is-going-to-hell.xml` |

## XMLTV feeds

All feeds are served with permissive CORS headers.

- **All channels in one guide:** `https://adult-swim-guide.vercel.app/epg.xml`
- **Single channel:** `https://adult-swim-guide.vercel.app/epg/{slug}.xml` — see the table above for slugs.

If there is no current schedule to serve, a feed returns `503` instead of an empty guide. The combined feed does this only when every channel is unavailable.

Each programme entry includes:

- `title` = series name, `sub-title` = episode name (XMLTV convention for Plex/Jellyfin/DVR)
- `desc` = episode description from TVMaze
- `icon` = show poster
- `episode-num` in both `onscreen` (`S01E01`) and `xmltv_ns` (zero-indexed `0.0.`) formats
- `category` (Animation, Comedy, Variety, Talk Show)

## JSON API

| Endpoint | Description |
| --- | --- |
| `GET /api/shows` | List all channels with poster art, per-channel EPG URL, and stream URL |
| `GET /api/current?show={slug}` | Now playing and up next for a channel |
| `GET /api/schedule/{hours}?show={slug}` | Schedule for the next N hours (default `24`, max `168`) |
| `GET /api/refresh?show={slug}` | Force a re-fetch (omit `show` to refresh all channels); at most once a minute per show on each server instance |
| `GET /api/status` | Data status for every channel (episodes loaded, last updated) |
| `GET /epg.xml` | Combined XMLTV guide for all 13 channels |
| `GET /epg/{slug}.xml` | XMLTV guide for a single channel |

Example:

```sh
curl "https://adult-swim-guide.vercel.app/api/current?show=rick-and-morty"
```

## How the data works

1. The Python function (`api/index.py`) fetches `https://www.adultswim.com/streams/{slug}` and parses the `__NEXT_DATA__` JSON embedded in the page to read each channel's marathon schedule.
2. Episode descriptions, season/episode numbers, and poster art are fetched from the [TVMaze API](https://api.tvmaze.com) and matched to schedule entries by episode name.
3. Data is cached in memory and refreshed every 30 minutes. Responses are also cached at Vercel's edge, from 10 seconds (now playing) to 15 minutes (feeds).
4. Gaps longer than 2 minutes between episodes are filled with "break" programmes so guide data stays continuous.

## Adding the guide to Plex

1. In Plex Web, open your server settings and go to **Live TV & DVR**.
2. Click **DVR Setup**. If you already have a DVR, delete it first — the XMLTV option only appears during initial setup.
3. Select your tuner, choose Antenna or Cable, and pick any country (it does not matter for XMLTV).
4. Click the link asking whether you have an **XMLTV guide**, choose a language, and paste a feed URL from above.
5. Name the guide, review the channel mapping, and finish.

Reference: [Using an XMLTV guide (Plex support)](https://support.plex.tv/articles/using-an-xmltv-guide/)

## Adding the guide to Jellyfin

1. Open the Jellyfin Dashboard and go to **Live TV**.
2. Under **TV Guide Data Providers**, add a provider and choose **XMLTV**.
3. Paste a feed URL from above and save.
4. Refresh guide data (menu names can differ slightly between versions).

> **Note:** the guide only supplies listings. Plex and Jellyfin still need a tuner or IPTV (M3U) source that actually provides the channels.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 15 (App Router), React 19, TypeScript 5 |
| Styling | Tailwind CSS 4, lucide-react icons, Inter and JetBrains Mono fonts |
| API | Python serverless function (`api/index.py`) — requests + BeautifulSoup |
| Data sources | adultswim.com stream pages (schedule), TVMaze (metadata) |
| Hosting | Vercel (Next.js frontend + Python function, wired together with rewrites) |

## Project structure

```
├── api/
│   └── index.py        # Python serverless function: scraping, JSON API, XMLTV generation
├── app/                # Next.js App Router: home page, /[slug] channels, /faq, /feeds, sitemap, robots
│   ├── [slug]/
│   ├── faq/
│   └── feeds/
├── components/         # GuideApp, OnAir, Schedule, AppSidebar, EpgFeeds, About (FAQ), ...
├── lib/                # Shared types, API client, channel metadata, site config
├── next.config.ts      # Rewrites that route /api and /epg*.xml to the Python function
├── requirements.txt    # Python dependencies
└── package.json
```

**How the routing works:** Next.js rewrites in `next.config.ts` forward `/api/*` and `/epg.xml` / `/epg/{slug}.xml` to the Python function, passing the original path in the `__p` query param. In production the rewrites hit the Vercel Python function directly; in local dev they can point at a locally running copy of the handler (see below).

## Local development

Prerequisites: **Node.js 20+**, **Python 3.9+**.

```sh
git clone https://github.com/jake56667788/adult-swim-guide.git
cd adult-swim-guide
npm install
npm run dev
```

The frontend runs at <http://localhost:3000>. Because the JSON/XMLTV endpoints live in the Python function, point the rewrites at a locally running handler:

1. Install Python dependencies: `pip install -r requirements.txt`
2. Run the handler, e.g. with a small launcher:

   ```python
   # run_api.py
   from http.server import HTTPServer
   from api.index import handler

   HTTPServer(("127.0.0.1", 3101), handler).serve_forever()
   ```

3. Start Next.js with the proxy origin set:

   ```sh
   API_PROXY_ORIGIN=http://127.0.0.1:3101 npm run dev
   ```

Alternatively, `vercel dev` runs the whole hybrid project (Next.js + Python function) in one go.

## Self-Hosting (Docker)

The single-container `Dockerfile` runs both the Next.js frontend and the Python API via `start.sh` (which starts `api_server.py` on `127.0.0.1:3101` alongside Next.js). It works out of the box on single-container hosts like Render, Railway, and Fly.io, as well as locally with Docker Compose:

```sh
cp .env.example .env   # optional (e.g. to set TMDB_API_KEY or REFRESH_SECRET)
docker compose up --build
```

- **Web guide:** <http://localhost:3000>
- **Combined XMLTV feed:** <http://localhost:3000/epg.xml>

Next.js proxies `/api/*` and `/epg*.xml` to `http://127.0.0.1:3101` inside the same container. `TMDB_API_KEY` is optional — `/api/tmdb-stills` is served directly by Next.js and is automatically skipped when unset.

### Updating

**Docker Compose:**

```sh
git pull && docker compose up --build -d
```

**Plain Docker (`Dockerfile`):**

```sh
git pull
docker build -t adult-swim-guide .
docker rm -f adult-swim-guide
docker run -d --name adult-swim-guide -p 3000:3000 --restart unless-stopped adult-swim-guide
```

If you use a `.env` file, add `--env-file .env` to the `docker run` command.

Hosted platforms like Render, Railway, and Vercel auto-update on push to `main`.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | No | Canonical site URL used for metadata and the sitemap. Falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then `https://adult-swim-guide.vercel.app` |
| `API_PROXY_ORIGIN` | Local dev only | Points `/api` rewrites at a locally running Python handler (e.g. `http://127.0.0.1:3101`). Leave unset in production so `/api` hits the Vercel Python function |
| `VERCEL_PROJECT_PRODUCTION_URL` | No | Set automatically by Vercel |

## Deployment

The project is designed for [Vercel](https://vercel.com):

- The Next.js frontend builds with `next build`.
- `api/index.py` runs as a Vercel Python serverless function.
- The rewrites in `next.config.ts` connect the two, so both the web guide and the XMLTV feeds are served from a single domain.

Import the repo into Vercel and deploy — no extra configuration is required for the default setup.

## Acknowledgements

- [Adult Swim](https://www.adultswim.com) — schedule data from the public 24/7 stream pages
- [TVMaze](https://www.tvmaze.com) — episode descriptions, season/episode numbers, and poster art
- [TMDB](https://www.themoviedb.org) — optional episode stills when `TMDB_API_KEY` is configured (this product uses the TMDB API but is not endorsed or certified by TMDB)

This is an unofficial fan-made guide. No video is hosted or streamed — all watch links point directly to [Adult Swim](https://www.adultswim.com).
