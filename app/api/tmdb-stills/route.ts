import { NextRequest, NextResponse } from "next/server";
import { CHANNEL_META, CHANNEL_NAMES, FALLBACK_SHOWS } from "@/lib/meta";

const TMDB_API_BASE = "https://api.themoviedb.org/3";
const TMDB_IMG_BASE = "https://image.tmdb.org/t/p/w500";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const ERROR_CACHE_TTL_MS = 45 * 1000; // 45 seconds for transient upstream errors
const FETCH_TIMEOUT_MS = 5000;
const MAX_EPISODES = 200;
const MAX_SEASONS = 20;
const MAX_CONCURRENCY = 5;
const MAX_SHOW_CACHE_ENTRIES = 100;
const MAX_SEASON_NUMS_CACHE_ENTRIES = 100;
const MAX_SEASON_INDEX_CACHE_ENTRIES = 300;
const MAX_MOVIE_CACHE_ENTRIES = 500;

type EpisodeQuery = {
  name: string;
  season?: number | null;
  episode?: number | null;
};

type RequestBody = {
  slug?: unknown;
  showTitle?: unknown;
  episodes?: unknown;
};

type SeasonIndex = {
  byNum: Map<number, string>;
  byTitle: Map<string, string>;
};

type CacheEntry<T> = {
  value: T;
  expiresAt: number;
};

type TmdbResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number | null; transient: boolean };

const showIdCache = new Map<string, CacheEntry<number | null>>();
const seasonNumsCache = new Map<number, CacheEntry<number[]>>();
const seasonIndexCache = new Map<string, CacheEntry<SeasonIndex | null>>();
const movieBackdropCache = new Map<string, CacheEntry<string>>();

// Matches lib/art.ts norm() so response keys align with client lookups.
function clientKey(s?: string | null): string {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

// Treats "&" and "and" equivalently during TMDB title matching.
function norm(s?: string | null): string {
  return String(s || "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");
}

function stripArticle(s: string): string {
  return s
    .trim()
    .replace(/,\s*(the|an|a)$/i, "")
    .replace(/^(the|an|a)\s+/i, "")
    .trim();
}

function normTitleVariants(s?: string | null): string[] {
  const raw = String(s || "").trim();
  if (!raw) return [];
  const full = norm(raw);
  const stripped = norm(stripArticle(raw));
  if (!full) return [];
  return stripped && stripped !== full ? [full, stripped] : [full];
}

// Skip short single-word titles on /search/movie unless they include the show name,
// to avoid matching unrelated movies (e.g. "Home", "Pilot").
function isSafeMovieQuery(title: string, showTitle: string): boolean {
  const cleaned = stripArticle(title);
  if (!cleaned) return false;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return true;
  const showNorm = norm(showTitle);
  return Boolean(showNorm && norm(cleaned).includes(showNorm));
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(limit, items.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const i = nextIndex++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

// Allowlist built from the repo's known channels so arbitrary titles can't burn TMDB quota.
const ALLOWED_SHOW_BY_NORM_NAME = new Map<string, string>();
for (const show of FALLBACK_SHOWS) {
  const key = norm(show.name);
  if (key) ALLOWED_SHOW_BY_NORM_NAME.set(key, show.name);
}
for (const [slug, name] of Object.entries(CHANNEL_NAMES)) {
  const key = norm(name);
  if (key) ALLOWED_SHOW_BY_NORM_NAME.set(key, name);
  const slugKey = norm(slug);
  if (slugKey && !ALLOWED_SHOW_BY_NORM_NAME.has(slugKey)) {
    ALLOWED_SHOW_BY_NORM_NAME.set(slugKey, name);
  }
}

function resolveAllowedShowTitle(slug: string, showTitle: string): string | null {
  if (slug && Object.prototype.hasOwnProperty.call(CHANNEL_META, slug)) {
    return CHANNEL_NAMES[slug] ?? ALLOWED_SHOW_BY_NORM_NAME.get(norm(slug)) ?? null;
  }
  const byTitle = ALLOWED_SHOW_BY_NORM_NAME.get(norm(showTitle));
  return byTitle ?? null;
}

function getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | undefined;
function getCached<T>(map: Map<number, CacheEntry<T>>, key: number): T | undefined;
function getCached<T>(
  map: Map<string | number, CacheEntry<T>>,
  key: string | number,
): T | undefined {
  const entry = map.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    map.delete(key);
    return undefined;
  }
  // Refresh insertion order for simple LRU eviction.
  map.delete(key);
  map.set(key, entry);
  return entry.value;
}

function setCached<T>(
  map: Map<string, CacheEntry<T>>,
  key: string,
  value: T,
  maxEntries: number,
  ttlMs?: number,
): void;
function setCached<T>(
  map: Map<number, CacheEntry<T>>,
  key: number,
  value: T,
  maxEntries: number,
  ttlMs?: number,
): void;
function setCached<T>(
  map: Map<string | number, CacheEntry<T>>,
  key: string | number,
  value: T,
  maxEntries: number,
  ttlMs: number = CACHE_TTL_MS,
): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxEntries) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function tmdbGet<T>(
  path: string,
  apiKey: string,
  params?: Record<string, string>,
): Promise<TmdbResult<T>> {
  const url = new URL(`${TMDB_API_BASE}${path}`);
  url.searchParams.set("api_key", apiKey);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
  }
  try {
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, transient: res.status !== 404 };
    }
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: null, transient: true };
  }
}

async function resolveShowId(
  showTitle: string,
  apiKey: string,
): Promise<number | null> {
  const key = norm(showTitle);
  if (!key) return null;

  const cached = getCached(showIdCache, key);
  if (cached !== undefined) return cached;

  type SearchRes = {
    results?: Array<{ id?: number; name?: string; original_name?: string }>;
  };
  const res = await tmdbGet<SearchRes>("/search/tv", apiKey, {
    query: showTitle,
    include_adult: "true",
  });

  if (!res.ok) {
    setCached(
      showIdCache,
      key,
      null,
      MAX_SHOW_CACHE_ENTRIES,
      res.transient ? ERROR_CACHE_TTL_MS : CACHE_TTL_MS,
    );
    return null;
  }

  const results = Array.isArray(res.data?.results) ? res.data.results : [];
  if (!results.length) {
    setCached(showIdCache, key, null, MAX_SHOW_CACHE_ENTRIES);
    return null;
  }

  const exact = results.find(
    (r) => norm(r.name) === key || norm(r.original_name) === key,
  );
  const picked = exact ?? results[0];
  const id = typeof picked?.id === "number" ? picked.id : null;
  setCached(showIdCache, key, id, MAX_SHOW_CACHE_ENTRIES);
  return id;
}

async function fetchShowSeasonNumbers(
  tvId: number,
  apiKey: string,
): Promise<number[]> {
  const cached = getCached(seasonNumsCache, tvId);
  if (cached !== undefined) return cached;

  type ShowRes = {
    seasons?: Array<{ season_number?: number }>;
  };
  const res = await tmdbGet<ShowRes>(`/tv/${tvId}`, apiKey);
  if (!res.ok) {
    setCached(
      seasonNumsCache,
      tvId,
      [],
      MAX_SEASON_NUMS_CACHE_ENTRIES,
      res.transient ? ERROR_CACHE_TTL_MS : CACHE_TTL_MS,
    );
    return [];
  }

  const nums = Array.isArray(res.data?.seasons)
    ? res.data.seasons
        .map((s) => s?.season_number)
        .filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0)
        .slice(0, MAX_SEASONS)
    : [];

  setCached(seasonNumsCache, tvId, nums, MAX_SEASON_NUMS_CACHE_ENTRIES);
  return nums;
}

async function fetchSeasonIndex(
  tvId: number,
  seasonNumber: number,
  apiKey: string,
): Promise<SeasonIndex | null> {
  const cacheKey = `${tvId}:${seasonNumber}`;
  const cached = getCached(seasonIndexCache, cacheKey);
  if (cached !== undefined) return cached;

  type SeasonRes = {
    episodes?: Array<{
      name?: string;
      episode_number?: number;
      still_path?: string | null;
    }>;
  };
  const res = await tmdbGet<SeasonRes>(
    `/tv/${tvId}/season/${seasonNumber}`,
    apiKey,
  );
  if (!res.ok) {
    setCached(
      seasonIndexCache,
      cacheKey,
      null,
      MAX_SEASON_INDEX_CACHE_ENTRIES,
      res.transient ? ERROR_CACHE_TTL_MS : CACHE_TTL_MS,
    );
    return null;
  }

  if (!Array.isArray(res.data?.episodes)) {
    setCached(seasonIndexCache, cacheKey, null, MAX_SEASON_INDEX_CACHE_ENTRIES);
    return null;
  }

  const byNum = new Map<number, string>();
  const byTitle = new Map<string, string>();
  for (const ep of res.data.episodes) {
    // Only native 16:9 episode still_path URLs — never portrait posters.
    if (typeof ep?.still_path !== "string" || !ep.still_path.startsWith("/")) {
      continue;
    }
    const stillUrl = `${TMDB_IMG_BASE}${ep.still_path}`;
    if (typeof ep.episode_number === "number" && Number.isInteger(ep.episode_number)) {
      byNum.set(ep.episode_number, stillUrl);
    }
    for (const v of normTitleVariants(ep.name)) {
      if (v && !byTitle.has(v)) {
        byTitle.set(v, stillUrl);
      }
    }
  }

  const index: SeasonIndex = { byNum, byTitle };
  setCached(seasonIndexCache, cacheKey, index, MAX_SEASON_INDEX_CACHE_ENTRIES);
  return index;
}

function findByTitleVariants(
  index: SeasonIndex | undefined,
  title: string,
): string {
  if (!index) return "";
  for (const v of normTitleVariants(title)) {
    const hit = index.byTitle.get(v);
    if (hit) return hit;
  }
  return "";
}

async function resolveMovieBackdrop(
  title: string,
  showTitle: string,
  apiKey: string,
): Promise<string> {
  if (!isSafeMovieQuery(title, showTitle)) return "";

  const cleanQuery = stripArticle(title);
  const queryKey = norm(cleanQuery || title);
  if (!queryKey) return "";

  const cached = getCached(movieBackdropCache, queryKey);
  if (cached !== undefined) return cached;

  type MovieSearchRes = {
    results?: Array<{
      title?: string;
      original_title?: string;
      backdrop_path?: string | null;
    }>;
  };
  const res = await tmdbGet<MovieSearchRes>("/search/movie", apiKey, {
    query: cleanQuery || title,
    include_adult: "true",
  });

  if (!res.ok) {
    setCached(
      movieBackdropCache,
      queryKey,
      "",
      MAX_MOVIE_CACHE_ENTRIES,
      res.transient ? ERROR_CACHE_TTL_MS : CACHE_TTL_MS,
    );
    return "";
  }

  const results = Array.isArray(res.data?.results) ? res.data.results : [];
  const wantedVariants = new Set(normTitleVariants(title));
  const exactFull = norm(title);
  const exactStripped = norm(cleanQuery);

  let matchedBackdrop = "";

  // 1. Prefer exact normalized title match
  for (const m of results) {
    if (typeof m?.backdrop_path !== "string" || !m.backdrop_path.startsWith("/")) {
      continue;
    }
    const t = norm(m.title);
    const ot = norm(m.original_title);
    if (t === exactFull || ot === exactFull) {
      matchedBackdrop = `${TMDB_IMG_BASE}${m.backdrop_path}`;
      break;
    }
  }

  // 2. Conservative fallback: match after stripping leading/trailing "The", "A", or "An"
  if (!matchedBackdrop && exactStripped) {
    for (const m of results) {
      if (typeof m?.backdrop_path !== "string" || !m.backdrop_path.startsWith("/")) {
        continue;
      }
      const candidates = [
        ...normTitleVariants(m.title),
        ...normTitleVariants(m.original_title),
      ];
      if (candidates.some((c) => wantedVariants.has(c))) {
        matchedBackdrop = `${TMDB_IMG_BASE}${m.backdrop_path}`;
        break;
      }
    }
  }

  setCached(movieBackdropCache, queryKey, matchedBackdrop, MAX_MOVIE_CACHE_ENTRIES);
  return matchedBackdrop;
}

function asInt(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.TMDB_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({ stills: {} });
    }

    const body = (await req.json().catch(() => null)) as RequestBody | null;
    const rawSlug = typeof body?.slug === "string" ? body.slug.trim() : "";
    const rawShowTitle =
      typeof body?.showTitle === "string" ? body.showTitle.trim() : "";
    const rawEpisodes = Array.isArray(body?.episodes) ? body.episodes : [];

    if ((!rawSlug && !rawShowTitle) || !rawEpisodes.length) {
      return NextResponse.json({ stills: {} });
    }

    // Lock endpoint to known repository channels only.
    const showTitle = resolveAllowedShowTitle(rawSlug, rawShowTitle);
    if (!showTitle) {
      return NextResponse.json(
        { error: "Show not allowed. This isn't a free TMDB proxy—go grab your own key." },
        { status: 403 },
      );
    }

    const episodes: EpisodeQuery[] = [];
    for (const item of rawEpisodes.slice(0, MAX_EPISODES)) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const name = typeof obj.name === "string" ? obj.name.trim() : "";
      if (!name) continue;
      episodes.push({
        name,
        season: asInt(obj.season),
        episode: asInt(obj.episode),
      });
    }

    if (!episodes.length) {
      return NextResponse.json({ stills: {} });
    }

    const stills: Record<string, string> = {};
    const unresolved: EpisodeQuery[] = [];

    const tvId = await resolveShowId(showTitle, apiKey);
    if (tvId) {
      // Collect explicit season numbers + Season 0 (specials).
      const requestedSeasons = new Set<number>([0]);
      for (const ep of episodes) {
        if (ep.season !== null && ep.season !== undefined) {
          requestedSeasons.add(ep.season);
        }
      }

      const seasonIndices = new Map<number, SeasonIndex>();
      const loadSeasons = async (nums: number[]) => {
        const toFetch = nums.filter((n) => !seasonIndices.has(n));
        if (!toFetch.length) return;
        const results = await mapWithConcurrency(
          toFetch,
          MAX_CONCURRENCY,
          async (n) => ({
            n,
            idx: await fetchSeasonIndex(tvId, n, apiKey),
          }),
        );
        for (const { n, idx } of results) {
          if (idx) seasonIndices.set(n, idx);
        }
      };

      await loadSeasons(Array.from(requestedSeasons));

      const matchInMap = (ep: EpisodeQuery): string => {
        if (
          ep.season !== null &&
          ep.season !== undefined &&
          ep.episode !== null &&
          ep.episode !== undefined
        ) {
          const byNum = seasonIndices.get(ep.season)?.byNum.get(ep.episode);
          if (byNum) return byNum;
        }
        if (ep.season !== null && ep.season !== undefined) {
          const bySeasonTitle = findByTitleVariants(
            seasonIndices.get(ep.season),
            ep.name,
          );
          if (bySeasonTitle) return bySeasonTitle;
        }
        const special = findByTitleVariants(seasonIndices.get(0), ep.name);
        if (special) return special;
        return "";
      };

      const pendingAfterPrimary: EpisodeQuery[] = [];
      for (const ep of episodes) {
        const hit = matchInMap(ep);
        if (hit) {
          stills[clientKey(ep.name)] = hit;
        } else {
          pendingAfterPrimary.push(ep);
        }
      }

      if (pendingAfterPrimary.length > 0) {
        const allSeasons = await fetchShowSeasonNumbers(tvId, apiKey);
        const remaining = allSeasons.filter((n) => !seasonIndices.has(n));
        await loadSeasons(remaining);

        for (const ep of pendingAfterPrimary) {
          const outKey = clientKey(ep.name);
          if (!outKey) continue;
          let found = "";
          for (const idx of seasonIndices.values()) {
            const hit = findByTitleVariants(idx, ep.name);
            if (hit) {
              found = hit;
              break;
            }
          }
          if (found) {
            stills[outKey] = found;
          } else {
            unresolved.push(ep);
          }
        }
      }
    } else {
      unresolved.push(...episodes);
    }

    // Fallback for unresolved specials: search TMDB movies and return native 16:9 backdrop_path only.
    if (unresolved.length > 0) {
      await mapWithConcurrency(unresolved, MAX_CONCURRENCY, async (ep) => {
        const outKey = clientKey(ep.name);
        if (!outKey || stills[outKey]) return;
        const backdrop = await resolveMovieBackdrop(ep.name, showTitle, apiKey);
        if (backdrop) {
          stills[outKey] = backdrop;
        }
      });
    }

    return NextResponse.json({ stills });
  } catch {
    return NextResponse.json({ stills: {} });
  }
}
