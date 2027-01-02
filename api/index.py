"""
Adult Swim EPG - Multi-Show Vercel Serverless API
Supports 13 Adult Swim 24/7 marathon streams with Plex-compatible XMLTV output.
"""

import hmac
import html
import json
import math
import os
import re
import time
from concurrent.futures import ThreadPoolExecutor
import threading
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse
import xml.etree.ElementTree as ET
from xml.etree.ElementTree import Element, SubElement, tostring

import requests
from bs4 import BeautifulSoup

# ─── Show Configuration ──────────────────────────────────────────────────────

SHOWS = {
    "rick-and-morty": {
        "name": "Rick and Morty",
        "slug": "rick-and-morty",
        "channel_id": "rick-and-morty-247",
        "tvmaze_id": 216,
        "category": "Animation",
    },
    "aqua-teen-hunger-force": {
        "name": "Aqua Teen Hunger Force",
        "slug": "aqua-teen-hunger-force",
        "channel_id": "aqua-teen-247",
        "tvmaze_id": 382,
        "category": "Animation",
    },
    "the-venture-bros": {
        "name": "The Venture Bros",
        "slug": "the-venture-bros",
        "channel_id": "venture-bros-247",
        "tvmaze_id": 304,
        "category": "Animation",
    },
    "off-the-air-smalls": {
        "name": "Off the Air",
        "slug": "off-the-air-smalls",
        "channel_id": "off-the-air-247",
        "tvmaze_id": 3971,
        "category": "Variety",
    },
    "metalocalypse": {
        "name": "Metalocalypse",
        "slug": "metalocalypse",
        "channel_id": "metalocalypse-247",
        "tvmaze_id": 928,
        "category": "Animation",
    },
    "primal": {
        "name": "Primal",
        "slug": "primal",
        "channel_id": "primal-247",
        "tvmaze_id": 42184,
        "category": "Animation",
    },
    "robot-chicken": {
        "name": "Robot Chicken",
        "slug": "robot-chicken",
        "channel_id": "robot-chicken-247",
        "tvmaze_id": 686,
        "category": "Animation",
    },
    "samurai-jack": {
        "name": "Samurai Jack",
        "slug": "samurai-jack",
        "channel_id": "samurai-jack-247",
        "tvmaze_id": 1603,
        "category": "Animation",
    },
    "the-eric-andre-show": {
        "name": "The Eric Andre Show",
        "slug": "the-eric-andre-show",
        "channel_id": "eric-andre-247",
        "tvmaze_id": 3970,
        "category": "Talk Show",
    },
    "channel-5": {
        "name": "Channel 5",
        "slug": "channel-5",
        "channel_id": "channel-5-247",
        "tvmaze_id": None,
        "category": "Variety",
    },
    "infomercials": {
        "name": "Infomercials",
        "slug": "infomercials",
        "channel_id": "infomercials-247",
        "tvmaze_id": 26853,
        "category": "Comedy",
    },
    "black-jesus": {
        "name": "Black Jesus",
        "slug": "black-jesus",
        "channel_id": "black-jesus-247",
        "tvmaze_id": 3155,
        "category": "Comedy",
    },
    "your-pretty-face-is-going-to-hell": {
        "name": "Your Pretty Face Is Going to Hell",
        "slug": "your-pretty-face-is-going-to-hell",
        "channel_id": "pretty-face-247",
        "tvmaze_id": 2446,
        "category": "Comedy",
    },
}

# ─── Global Storage ───────────────────────────────────────────────────────────

# Per-show schedule: { slug: { 'schedule': [...], 'last_updated': datetime } }
schedule_data = {}

# Per-show episode descriptions: { slug: { episode_name: description } }
episode_descriptions = {}

# Per-show episode images: { slug: { episode_name: image_url } }
episode_images = {}

# Show poster URLs from TVMaze: { slug: poster_url }
show_posters = {}

# Show season/episode lookup from TVMaze: { slug: { episode_name: (season, ep) } }
episode_lookups = {}

# Last schedule fetch attempt: { slug: (time.monotonic(), succeeded) }
last_attempt = {}

# Last TVMaze fetch attempt: { slug: (time.monotonic(), succeeded) }
last_tvmaze_attempt = {}

# Minimum seconds between forced re-fetches of one show (per server instance)
REFRESH_COOLDOWN = 60

# Lock for thread-safe updates to global schedule/metadata stores
data_lock = threading.Lock()

# Illegal XML 1.0 control characters that break XMLTV parsers
_XML_ILLEGAL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")

# Strip punctuation/whitespace for resilient title matching across APIs
_NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


def _norm_title(name):
    """Normalize an episode title (lowercase alphanumeric only)."""
    if not name or not isinstance(name, str):
        return ""
    return _NON_ALNUM_RE.sub("", name.lower()).strip()


def _to_https(url):
    """Upgrade http:// image URLs to https:// to avoid mixed content."""
    if not url or not isinstance(url, str):
        return ""
    return re.sub(r"^http:", "https:", url)


def _xml_safe(text):
    """Strip characters that are invalid in XML 1.0."""
    return _XML_ILLEGAL_RE.sub("", text) if text else ""


def _as_int(value):
    """Return value if it is an int (excluding bool), else None."""
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return value
    return None


def _is_on_cooldown(attempts, slug):
    with data_lock:
        attempt = attempts.get(slug)
    return bool(attempt and time.monotonic() - attempt[0] < REFRESH_COOLDOWN)


def _reserve_attempt(attempts, slug):
    """Atomically reserve a cooldown slot before fetching upstream.

    Returns True if this caller acquired the slot, False if on cooldown.
    """
    with data_lock:
        attempt = attempts.get(slug)
        if attempt and time.monotonic() - attempt[0] < REFRESH_COOLDOWN:
            return False
        attempts[slug] = (time.monotonic(), False)
        return True


# ─── Data Fetching ────────────────────────────────────────────────────────────


def fetch_schedule_from_adult_swim(slug):
    """Fetch schedule for a show and record the attempt for the cooldown."""
    ok = _fetch_schedule(slug)
    with data_lock:
        last_attempt[slug] = (time.monotonic(), ok)
    return ok


def _select_marathon_schedule(marathon_data, slug):
    """Pick the best marathon schedule list for `slug`.

    Prefers a key matching the show slug or configured channel_id when
    multiple non-empty keys are present, falling back to the first non-empty
    list otherwise. Returns (selected_key, schedule_list, candidate_keys).
    """
    if not isinstance(marathon_data, dict):
        return None, None, []

    candidates = [
        (key, val)
        for key, val in marathon_data.items()
        if val and isinstance(val, list) and len(val) > 0
    ]
    if not candidates:
        return None, None, []

    candidate_keys = [k for k, _ in candidates]
    if len(candidates) == 1:
        return candidates[0][0], candidates[0][1], candidate_keys

    norm_slug = _norm_title(slug)
    channel_id = SHOWS.get(slug, {}).get("channel_id", "")
    norm_channel = _norm_title(channel_id)

    # 1. Exact normalized match against slug or channel_id
    for key, val in candidates:
        nk = _norm_title(str(key))
        if nk and (nk == norm_slug or (norm_channel and nk == norm_channel)):
            return key, val, candidate_keys

    # 2. Substring match against slug or channel_id
    for key, val in candidates:
        nk = _norm_title(str(key))
        if nk and (
            (norm_slug and norm_slug in nk)
            or (norm_channel and norm_channel in nk)
        ):
            return key, val, candidate_keys

    # 3. Fallback to the first non-empty list
    return candidates[0][0], candidates[0][1], candidate_keys


def _fetch_schedule(slug):
    """Fetch schedule for a given show from Adult Swim streams."""
    url = f"https://www.adultswim.com/streams/{slug}"

    try:
        response = requests.get(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            },
            timeout=15,
        )
        response.raise_for_status()

        soup = BeautifulSoup(response.text, "html.parser")
        script_tag = soup.find("script", {"id": "__NEXT_DATA__"})

        if not script_tag:
            print(f"[{slug}] No __NEXT_DATA__ script tag found")
            return False

        raw_json = script_tag.string or script_tag.get_text()
        if not raw_json:
            print(f"[{slug}] Empty __NEXT_DATA__ script tag")
            return False

        data = json.loads(raw_json)
        redux_state = data.get("props", {}).get("__REDUX_STATE__", {})
        marathon_data = redux_state.get("marathon", {})

        selected_key, schedule, candidate_keys = _select_marathon_schedule(
            marathon_data, slug
        )
        if schedule:
            with data_lock:
                schedule_data[slug] = {
                    "schedule": schedule,
                    "last_updated": datetime.now(timezone.utc),
                }
            if len(candidate_keys) > 1:
                print(
                    f"[{slug}] Multiple marathon keys {candidate_keys}; "
                    f"selected '{selected_key}' ({len(schedule)} episodes)"
                )
            else:
                print(f"[{slug}] Fetched {len(schedule)} episodes")
            return True

        print(f"[{slug}] No marathon data found")
        return False

    except Exception as e:
        print(f"[{slug}] Error fetching schedule: {e}")
        return False


def refresh_show(slug):
    """Forced re-fetch, respecting per-show cooldowns for upstream APIs."""
    if _reserve_attempt(last_attempt, slug):
        ok = fetch_schedule_from_adult_swim(slug)
    else:
        with data_lock:
            attempt = last_attempt.get(slug)
            ok = bool(attempt and attempt[1])
    if _reserve_attempt(last_tvmaze_attempt, slug):
        fetch_tvmaze_data(slug)
    return ok


def clean_summary(raw):
    """Turn a TVMaze HTML summary into plain synopsis text.

    TVMaze appends "Featured videos" / "Featured music" credit sections after
    the synopsis. Those are cut off here, paragraph and line breaks become
    newlines, and HTML entities are decoded.
    """
    if not raw:
        return ""
    raw = re.split(r"<b>\s*Featured", raw, maxsplit=1)[0]
    raw = re.sub(r"<br\s*/?>|</p>", "\n", raw, flags=re.IGNORECASE)
    text = html.unescape(re.sub(r"<[^<]+?>", "", raw))
    lines = [line.strip() for line in text.split("\n")]
    return "\n".join(line for line in lines if line).strip()


def fetch_tvmaze_data(slug):
    """Fetch episode descriptions, images, and show poster from TVMaze."""
    show_config = SHOWS.get(slug)
    if not show_config or not show_config.get("tvmaze_id"):
        return False

    tvmaze_id = show_config["tvmaze_id"]
    ok = False

    try:
        # One request for show and episodes: TVMaze allows about 20 calls per
        # 10 seconds, and a cold start loads every show at once.
        url = f"https://api.tvmaze.com/shows/{tvmaze_id}?embed=episodes"
        resp = requests.get(url, timeout=10)
        if resp.status_code == 429:
            retry_after_raw = resp.headers.get("Retry-After", "2")
            try:
                delay = float(retry_after_raw)
            except (TypeError, ValueError):
                delay = 2.0
            delay = max(0.5, min(delay, 5.0))
            time.sleep(delay)
            resp = requests.get(url, timeout=10)
        resp.raise_for_status()
        show_info = resp.json()

        # Store show poster
        images = show_info.get("image") or {}
        poster_url = _to_https(images.get("original") or images.get("medium", ""))

        episodes = (show_info.get("_embedded") or {}).get("episodes") or []

        descs = {}
        imgs = {}
        lookups = {}

        for episode in episodes:
            key = _norm_title(episode.get("name"))
            if not key:
                continue

            # Description: the synopsis only (credits are dropped)
            descs[key] = (
                clean_summary(episode.get("summary")) or "No description available."
            )

            # Episode image — prefer original (full resolution), fall back to medium
            ep_image = episode.get("image") or {}
            if ep_image:
                imgs[key] = _to_https(
                    ep_image.get("original") or ep_image.get("medium", "")
                )

            # Season/Episode lookup
            season = _as_int(episode.get("season"))
            ep_num = _as_int(episode.get("number"))
            if season and ep_num:
                lookups[key] = (season, ep_num)

        with data_lock:
            show_posters[slug] = poster_url
            episode_descriptions[slug] = descs
            episode_images[slug] = imgs
            episode_lookups[slug] = lookups

        print(
            f"[{slug}] Fetched {len(episodes)} episodes from TVMaze (poster: {'yes' if poster_url else 'no'})"
        )
        ok = True

    except Exception as e:
        print(f"[{slug}] Error fetching TVMaze data: {e}")

    with data_lock:
        last_tvmaze_attempt[slug] = (time.monotonic(), ok)
    return ok


def needs_refresh(slug):
    """True when a show has no schedule, or its schedule is older than 30 minutes."""
    with data_lock:
        show_schedule = schedule_data.get(slug, {})
        last_updated = show_schedule.get("last_updated")
    if not show_schedule.get("schedule") or last_updated is None:
        return True
    if last_updated.tzinfo is None:
        return (datetime.now() - last_updated).total_seconds() > 1800
    return (datetime.now(timezone.utc) - last_updated).total_seconds() > 1800


def _needs_tvmaze_retry(slug):
    if not SHOWS.get(slug, {}).get("tvmaze_id"):
        return False
    with data_lock:
        missing_descs = slug not in episode_descriptions
    return missing_descs and not _is_on_cooldown(last_tvmaze_attempt, slug)


def ensure_data(slug=None):
    """Ensure schedule and metadata are loaded for given show(s)."""
    slugs = [slug] if slug else list(SHOWS.keys())

    for s in slugs:
        if needs_refresh(s) and _reserve_attempt(last_attempt, s):
            fetch_schedule_from_adult_swim(s)
            if _reserve_attempt(last_tvmaze_attempt, s):
                fetch_tvmaze_data(s)
        elif _needs_tvmaze_retry(s) and _reserve_attempt(last_tvmaze_attempt, s):
            # Schedule is fresh, but TVMaze metadata never loaded (e.g. a
            # transient failure on the very first request) — retry it.
            fetch_tvmaze_data(s)


def ensure_all_data():
    """Load data for every show that needs it, in parallel.

    Sequentially fetching 13 schedules plus metadata can exceed the serverless
    function time limit on a cold start; fetching in parallel keeps /epg.xml
    responsive.
    """
    needs_work = [
        slug
        for slug in SHOWS
        if (needs_refresh(slug) and not _is_on_cooldown(last_attempt, slug))
        or _needs_tvmaze_retry(slug)
    ]
    if not needs_work:
        return
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(ensure_data, needs_work))


def has_upcoming(slug):
    """True when the show has at least one programme that has not ended."""
    now_ms = datetime.now(timezone.utc).timestamp() * 1000
    with data_lock:
        episodes = list(schedule_data.get(slug, {}).get("schedule", []))
    return any(
        (ep.get("startTime") or 0) + (ep.get("duration") or 0) * 1000 > now_ms
        for ep in episodes
    )


# ─── Episode Helpers ──────────────────────────────────────────────────────────


def get_current_episode(slug):
    with data_lock:
        show_schedule = list(schedule_data.get(slug, {}).get("schedule", []))
    if not show_schedule:
        return None

    current_time = datetime.now(timezone.utc).timestamp() * 1000

    for episode in show_schedule:
        start_time = episode.get("startTime") or 0
        duration = (episode.get("duration") or 0) * 1000
        end_time = start_time + duration

        if start_time <= current_time < end_time:
            return episode

    return None


def get_next_episode(slug):
    with data_lock:
        show_schedule = list(schedule_data.get(slug, {}).get("schedule", []))
    if not show_schedule:
        return None

    current_time = datetime.now(timezone.utc).timestamp() * 1000

    for i, episode in enumerate(show_schedule):
        start_time = episode.get("startTime") or 0
        duration = (episode.get("duration") or 0) * 1000
        end_time = start_time + duration

        if start_time <= current_time < end_time:
            if i + 1 < len(show_schedule):
                return show_schedule[i + 1]
            return None

    # During a gap between programmes, "up next" should still identify the
    # first programme that has not started yet.
    for episode in show_schedule:
        if (episode.get("startTime") or 0) > current_time:
            return episode

    return None


def format_episode(episode, slug):
    if not episode:
        return None

    start_time = episode.get("startTime") or 0
    start_dt = datetime.fromtimestamp(start_time / 1000, tz=timezone.utc)

    season = _as_int(episode.get("seasonNumber"))
    ep_num = _as_int(episode.get("episodeNumber"))
    episode_name = episode.get("episodeName") or "Unknown"

    # Look up season/episode and description from TVMaze data (normalized key)
    norm_name = _norm_title(episode_name)
    with data_lock:
        lookups = episode_lookups.get(slug, {})
        descs = episode_descriptions.get(slug, {})
        if (season is None or ep_num is None or (season == 0 and ep_num == 0)) and norm_name in lookups:
            season, ep_num = lookups[norm_name]
        description = descs.get(norm_name, "No description available.")

    show_config = SHOWS.get(slug, {})

    return {
        "episodeName": episode_name,
        "seasonNumber": season,
        "episodeNumber": ep_num,
        # Whole minutes, rounded up: rounding down made clients think an
        # episode had ended early and refetch in a loop.
        "duration": math.ceil((episode.get("duration") or 0) / 60),
        "startTime": start_time,
        "startTimeFormatted": start_dt.strftime("%I:%M %p UTC"),
        "seriesName": show_config.get("name", episode.get("seriesName", "Unknown")),
        "description": description,
        "slug": slug,
    }


# ─── Break Quotes (Adult Swim generic) ────────────────────────────────────────

BREAK_QUOTES = [
    ("Commercial Break", "We'll be right back after these messages from our sponsors."),
    ("Bump Time", "Adult Swim. [as]"),
    ("[as] Break", "All kids out of the pool. Adults only."),
    ("Snack Run", "Go grab some snacks. We'll wait."),
    ("Station Break", "You're watching Adult Swim. Yes, at this hour."),
    ("Intermission", "Perfect time to contemplate the void. Or get a drink."),
    ("[as] Moment", "Do something productive. Or don't. We don't judge."),
    ("Break Time", "This is the part where you look at your phone."),
    ("Adult Swim Bump", "Hey. We're still here. Are you?"),
    ("Late Night Pause", "It's late. You should probably go to bed. But you won't."),
    (
        "[as] Interlude",
        "The gap between episodes. Like the gap between meaning and existence.",
    ),
    ("Pool Break", "The pool is closed for maintenance. Be right back."),
    ("Message From [as]", "Remember: sleep is just death being shy."),
    ("[as] Says", "You're not watching this alone at 3am... right?"),
    ("Brief Pause", "We'll be right back. Probably. No promises."),
]

# ─── XMLTV EPG Generation ────────────────────────────────────────────────────


def xmltv_time(dt):
    """Format a datetime as an XMLTV timestamp, always in UTC with an explicit
    offset. Naive timestamps only worked because the server ran in UTC; the
    trailing ' +0000' is part of the XMLTV time format and makes the feed
    correct regardless of the host timezone."""
    return dt.strftime("%Y%m%d%H%M%S %z")


def generate_epg_xml(slugs=None):
    """Generate XMLTV format EPG with poster icons for Plex compatibility."""
    if slugs is None:
        slugs = list(SHOWS.keys())

    tv = Element("tv")
    tv.set("generator-info-name", "Adult Swim EPG")
    tv.set("generator-info-url", "https://www.adultswim.com")

    # Take shallow snapshots under data_lock so serialization runs lock-free.
    with data_lock:
        posters_snap = {s: show_posters.get(s, "") for s in slugs}
        schedules_snap = {
            s: list(schedule_data.get(s, {}).get("schedule", [])) for s in slugs
        }
        descs_snap = {s: dict(episode_descriptions.get(s, {})) for s in slugs}
        imgs_snap = {s: dict(episode_images.get(s, {})) for s in slugs}
        lookups_snap = {s: dict(episode_lookups.get(s, {})) for s in slugs}

    # Add channels
    for slug in slugs:
        show = SHOWS.get(slug)
        if not show:
            continue

        channel = SubElement(tv, "channel")
        channel.set("id", show["channel_id"])

        display_name = SubElement(channel, "display-name")
        display_name.text = f"{show['name']} 24/7"

        # Channel icon/poster for Plex
        poster = posters_snap.get(slug, "")
        if poster:
            icon = SubElement(channel, "icon")
            icon.set("src", poster)

    # Add programmes per channel
    for slug in slugs:
        show = SHOWS.get(slug)
        if not show:
            continue

        show_schedule = schedules_snap.get(slug, [])
        descs = descs_snap.get(slug, {})
        imgs = imgs_snap.get(slug, {})
        lookups = lookups_snap.get(slug, {})
        poster = posters_snap.get(slug, "")
        quote_index = 0
        prev_end_time = None

        for i, episode in enumerate(show_schedule):
            start_ms = episode.get("startTime") or 0
            duration_sec = episode.get("duration") or 0
            if start_ms <= 0 or duration_sec <= 0:
                continue
            # UTC-aware timestamp so the XMLTV output is correct on any host.
            start_dt = datetime.fromtimestamp(start_ms / 1000, tz=timezone.utc)
            end_dt = start_dt + timedelta(seconds=duration_sec)

            # Check for gap → add break programme
            if prev_end_time:
                gap_seconds = (start_dt - prev_end_time).total_seconds()
                if gap_seconds > 120:
                    quote = BREAK_QUOTES[quote_index % len(BREAK_QUOTES)]
                    quote_index += 1

                    break_prog = SubElement(tv, "programme")
                    break_prog.set("channel", show["channel_id"])
                    break_prog.set("start", xmltv_time(prev_end_time))
                    break_prog.set("stop", xmltv_time(start_dt))

                    break_title = SubElement(break_prog, "title")
                    break_title.set("lang", "en")
                    break_title.text = quote[0]

                    break_desc = SubElement(break_prog, "desc")
                    break_desc.set("lang", "en")
                    break_desc.text = quote[1]

                    break_cat = SubElement(break_prog, "category")
                    break_cat.set("lang", "en")
                    break_cat.text = "Commercial Break"

            # Add episode programme
            programme = SubElement(tv, "programme")
            programme.set("channel", show["channel_id"])
            programme.set("start", xmltv_time(start_dt))
            programme.set("stop", xmltv_time(end_dt))

            episode_name = episode.get("episodeName") or "Unknown"

            # Title = show/series name (XMLTV convention for Plex/Jellyfin/DVR)
            title = SubElement(programme, "title")
            title.set("lang", "en")
            title.text = _xml_safe(show["name"])

            # Sub-title = episode name
            sub_title = SubElement(programme, "sub-title")
            sub_title.set("lang", "en")
            sub_title.text = _xml_safe(episode_name)

            norm_name = _norm_title(episode_name)
            desc_text = descs.get(norm_name, "No description available.")
            desc = SubElement(programme, "desc")
            desc.set("lang", "en")
            desc.text = _xml_safe(desc_text)

            # Programme artwork — prefer per-episode image, fall back to show poster
            ep_icon = imgs.get(norm_name) or poster
            if ep_icon:
                icon = SubElement(programme, "icon")
                icon.set("src", ep_icon)

            # Episode number
            season = _as_int(episode.get("seasonNumber"))
            ep_num = _as_int(episode.get("episodeNumber"))

            if (season is None or ep_num is None or (season == 0 and ep_num == 0)) and norm_name in lookups:
                season, ep_num = lookups[norm_name]

            if season is not None and ep_num is not None and not (season == 0 and ep_num == 0):
                # onscreen format: S01E01 (or S00E01 for specials)
                episode_num_onscreen = SubElement(programme, "episode-num")
                episode_num_onscreen.set("system", "onscreen")
                episode_num_onscreen.text = f"S{season:02d}E{ep_num:02d}"

                # xmltv_ns format: 0.0. (zero-indexed; positive seasons/episodes only)
                if season > 0 and ep_num > 0:
                    episode_num_xmltv = SubElement(programme, "episode-num")
                    episode_num_xmltv.set("system", "xmltv_ns")
                    episode_num_xmltv.text = f"{season - 1}.{ep_num - 1}."

            category = SubElement(programme, "category")
            category.set("lang", "en")
            category.text = _xml_safe(show["category"])

            prev_end_time = end_dt

    if hasattr(ET, "indent"):
        ET.indent(tv, space="  ")
    return tostring(tv, encoding="utf-8", xml_declaration=True).decode("utf-8")


# ─── Static Files ─────────────────────────────────────────────────────────────


def get_static_file(filename):
    """Read a text asset from the project's static/ directory.

    The filename comes straight from the request URL and is validated
    strictly before it is joined onto the static root. os.path.join()
    passes absolute paths through unchanged (an extra "/" right after the
    prefix turns the rest of the URL into an absolute path) and ".."
    segments climb out of static/, so without this check a request such as
    /static//proc/self/environ could read and serve arbitrary server files
    — including the function's environment variables.
    """
    if not filename or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", filename):
        return None
    static_path = os.path.join(
        os.path.dirname(os.path.dirname(__file__)), "static", filename
    )
    try:
        with open(static_path, "r", encoding="utf-8") as f:
            return f.read()
    except Exception:
        return None


# ─── Request Handler ──────────────────────────────────────────────────────────


def edge_cache(seconds):
    """Cache-Control for Vercel's CDN; browsers always revalidate."""
    return f"public, max-age=0, s-maxage={seconds}"


class handler(BaseHTTPRequestHandler):
    def send_body(
        self, status, content_type, body, cache="no-store", extra_headers=None
    ):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", cache)
        if status == 503:
            self.send_header("Retry-After", "300")
        if extra_headers:
            for key, value in extra_headers.items():
                self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body.encode())

    def send_json(self, payload, status=200, cache="no-store", extra_headers=None):
        self.send_body(
            status,
            "application/json",
            json.dumps(payload),
            cache,
            extra_headers=extra_headers,
        )

    def send_epg(self, slugs):
        """Serve XMLTV, or 503 when there is nothing current to serve, so that
        Plex/Jellyfin keep the guide they already have."""
        loaded = [s for s in slugs if has_upcoming(s)]
        if not loaded:
            self.send_json({"error": "Schedule unavailable"}, status=503)
            return
        # A partial combined feed is cached briefly so it recovers quickly.
        ttl = 900 if len(loaded) == len(slugs) else 60
        self.send_body(
            200,
            "application/xml; charset=utf-8",
            generate_epg_xml(slugs=slugs),
            edge_cache(ttl),
        )

    def do_OPTIONS(self):
        origin = self.headers.get("Origin", "")
        allowed_origin = (
            os.environ.get("ALLOWED_ORIGIN")
            or os.environ.get("NEXT_PUBLIC_SITE_URL")
            or ""
        ).rstrip("/")
        host = self.headers.get("Host", "")
        parsed_origin = urlparse(origin) if origin else None
        is_same_origin = bool(
            parsed_origin and parsed_origin.netloc and host and parsed_origin.netloc == host
        )
        cors_origin = ""
        if allowed_origin and origin == allowed_origin:
            cors_origin = allowed_origin
        elif is_same_origin:
            cors_origin = origin

        self.send_response(204)
        if cors_origin:
            self.send_header("Access-Control-Allow-Origin", cors_origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization, X-Refresh-Secret",
        )
        self.end_headers()

    def do_GET(self):
        parsed_path = urlparse(self.path)
        params = parse_qs(parsed_path.query)
        # vercel.json rewrites pass the original request path in the __p query
        # param, because the runtime may report the rewritten path ("/api").
        path = params.get("__p", [parsed_path.path])[0]

        # ── Static files ──
        if path.startswith("/static/"):
            # Slice the prefix off once; str.replace() would also rewrite any
            # later "/static/" occurring inside the requested filename.
            filename = path[len("/static/"):]
            content = get_static_file(filename)
            if content:
                if filename.endswith(".css"):
                    content_type = "text/css"
                elif filename.endswith(".js"):
                    content_type = "application/javascript"
                else:
                    content_type = "text/plain"

                self.send_body(200, content_type, content, edge_cache(3600))
            else:
                self.send_response(404)
                self.end_headers()
            return

        # ── API: List all shows ──
        if path == "/api/shows":
            ensure_all_data()
            with data_lock:
                posters_snap = dict(show_posters)

            host = self.headers.get("Host", "localhost")
            hostname = host.rsplit(":", 1)[0].lower() if ":" in host and not host.endswith("]") else host.lower()
            is_local = hostname in ("localhost", "127.0.0.1", "[::1]")
            protocol = "http" if is_local else "https"
            base_url = f"{protocol}://{host}"

            shows_list = []
            for slug, show in SHOWS.items():
                shows_list.append(
                    {
                        "slug": slug,
                        "name": show["name"],
                        "channel_id": show["channel_id"],
                        "category": show["category"],
                        "poster": posters_snap.get(slug, ""),
                        "epg_url": f"{base_url}/epg/{slug}.xml",
                        "stream_url": f"https://www.adultswim.com/streams/{slug}",
                    }
                )

            self.send_json(
                {
                    "shows": shows_list,
                    "combined_epg_url": f"{base_url}/epg.xml",
                    "total": len(shows_list),
                },
                cache=edge_cache(300),
            )
            return

        # ── API: Current episode ──
        if path == "/api/current":
            slug = params.get("show", ["rick-and-morty"])[0]
            if slug not in SHOWS:
                self.send_json({"error": f'Show "{slug}" not found'}, status=404)
                return

            ensure_data(slug)
            current = get_current_episode(slug)
            next_ep = get_next_episode(slug)

            with data_lock:
                show_last_updated = schedule_data.get(slug, {}).get("last_updated")
                poster = show_posters.get(slug, "")

            self.send_json(
                {
                    "now_playing": format_episode(current, slug),
                    "up_next": format_episode(next_ep, slug),
                    "show": SHOWS[slug]["name"],
                    "poster": poster,
                    "last_updated": show_last_updated.isoformat()
                    if show_last_updated
                    else None,
                },
                cache=edge_cache(10) if has_upcoming(slug) else "no-store",
            )
            return

        # ── API: Schedule ──
        if path == "/api/schedule" or path.startswith("/api/schedule/"):
            slug = params.get("show", ["rick-and-morty"])[0]
            if slug not in SHOWS:
                self.send_json({"error": f'Show "{slug}" not found'}, status=404)
                return

            hours = 24
            sched_path = path.rstrip("/")
            if "/" in sched_path and sched_path != "/api/schedule":
                raw_hours = sched_path.split("/")[-1]
                try:
                    hours = int(raw_hours)
                except ValueError:
                    self.send_json(
                        {"error": f'Invalid hours value "{raw_hours}"'},
                        status=400,
                    )
                    return
            hours = max(1, min(hours, 168))

            ensure_data(slug)

            current_time = datetime.now(timezone.utc).timestamp() * 1000
            end_time = current_time + (hours * 60 * 60 * 1000)

            with data_lock:
                show_entry = schedule_data.get(slug, {})
                show_schedule = list(show_entry.get("schedule", []))
                show_last_updated = show_entry.get("last_updated")

            filtered = []
            for episode in show_schedule:
                start_time = episode.get("startTime") or 0
                duration_ms = (episode.get("duration") or 0) * 1000
                # Include the episode already on the air. Comparing only the
                # start time dropped it the moment it began, so the schedule
                # list never contained the current program.
                if start_time + duration_ms > current_time and start_time <= end_time:
                    filtered.append(format_episode(episode, slug))

            self.send_json(
                {
                    "schedule": filtered,
                    "show": SHOWS[slug]["name"],
                    "hours": hours,
                    "total_episodes": len(filtered),
                    "last_updated": show_last_updated.isoformat()
                    if show_last_updated
                    else None,
                },
                cache=edge_cache(30) if filtered else "no-store",
            )
            return

        # ── API: Refresh (POST only) ──
        if path == "/api/refresh":
            self.send_json(
                {"error": "Method not allowed. Use POST."},
                status=405,
                extra_headers={"Allow": "POST"},
            )
            return

        # ── API: Status ──
        if path == "/api/status":
            with data_lock:
                sched_snap = {s: schedule_data.get(s, {}) for s in SHOWS}
                posters_snap = dict(show_posters)

            show_statuses = {}
            for slug, show in SHOWS.items():
                show_sched = sched_snap.get(slug, {})
                last_updated = show_sched.get("last_updated")
                show_statuses[slug] = {
                    "name": show["name"],
                    "episodes_loaded": len(show_sched.get("schedule", [])),
                    "last_updated": last_updated.isoformat() if last_updated else None,
                    "has_poster": bool(posters_snap.get(slug)),
                }

            self.send_json(
                {
                    "status": "running",
                    "shows": show_statuses,
                    "total_shows": len(SHOWS),
                }
            )
            return

        # ── EPG: Combined XML (all channels) ──
        if path == "/epg.xml":
            ensure_all_data()
            self.send_epg(list(SHOWS.keys()))
            return

        # ── EPG: Per-show XML ──
        epg_match = re.match(r"^/epg/([a-z0-9-]+)\.xml$", path)
        if epg_match:
            slug = epg_match.group(1)
            if slug in SHOWS:
                ensure_data(slug)
                self.send_epg([slug])
            else:
                self.send_json({"error": f'Show "{slug}" not found'}, status=404)
            return

        # ── Unknown path ──
        # Previously this returned HTTP 200 with a "Template not found" HTML
        # page (left over from the v1 Flask setup, which referenced templates/
        # and static/ directories that don't exist in this repo).
        self.send_json({"error": "Not found"}, status=404)

    def do_POST(self):
        parsed_path = urlparse(self.path)
        params = parse_qs(parsed_path.query)
        path = params.get("__p", [parsed_path.path])[0]

        # ── API: Refresh ──
        if path == "/api/refresh":
            secret = os.environ.get("REFRESH_SECRET", "")
            if secret:
                auth_header = self.headers.get("Authorization", "")
                provided = (
                    auth_header[len("Bearer "):].strip()
                    if auth_header.startswith("Bearer ")
                    else self.headers.get("X-Refresh-Secret", "").strip()
                )
                if not hmac.compare_digest(provided, secret):
                    self.send_json({"error": "Unauthorized"}, status=401)
                    return

            slug = params.get("show", [None])[0]
            if slug is not None:
                if slug not in SHOWS:
                    self.send_json({"error": f'Show "{slug}" not found'}, status=404)
                    return
                success = refresh_show(slug)
            else:
                # Refresh every show in parallel — fetching 13 streams
                # sequentially can exceed the function time limit.
                with ThreadPoolExecutor(max_workers=6) as pool:
                    success = all(list(pool.map(refresh_show, SHOWS.keys())))

            self.send_json({"success": success, "total_shows": len(SHOWS)})
            return

        self.send_json({"error": "Not found"}, status=404)
