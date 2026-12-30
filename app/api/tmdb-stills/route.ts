import { NextRequest, NextResponse } from "next/server";

const TMDB_API_BASE = "https://api.themoviedb.org/3";
const TMDB_IMG_BASE = "https://image.tmdb.org/t/p/w500";
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const FETCH_TIMEOUT_MS = 5000;
const MAX_EPISODES = 200;
const MAX_SEASONS = 20;

type EpisodeQuery = {
  name: string;
  season?: number | null;
  episode?: number | null;
};

type RequestBody = {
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

const showIdCache = new Map<string, CacheEntry<number | null>>();
const seasonNumsCache = new Map<number, CacheEntry<number[]>>();
const seasonIndexCache = new Map<string, CacheEntry<SeasonIndex | null>>();

function norm(s?: string | null): string {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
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
  return entry.value;
}

function setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T): void;
function setCached<T>(map: Map<number, CacheEntry<T>>, key: number, value: T): void;
function setCached<T>(
  map: Map<string | number, CacheEntry<T>>,
  key: string | number,
  value: T,
): void {
  map.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

async function tmdbGet<T>(
  path: string,
  apiKey: string,
  params?: Record<string, string>,
): Promise<T | null> {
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
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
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
  const data = await tmdbGet<SearchRes>("/search/tv", apiKey, {
    query: showTitle,
    include_adult: "true",
  });

  const results = Array.isArray(data?.results) ? data.results : [];
  if (!results.length) {
    setCached(showIdCache, key, null);
    return null;
  }

  const exact = results.find(
    (r) => norm(r.name) === key || norm(r.original_name) === key,
  );
  const picked = exact ?? results[0];
  const id = typeof picked?.id === "number" ? picked.id : null;
  setCached(showIdCache, key, id);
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
  const data = await tmdbGet<ShowRes>(`/tv/${tvId}`, apiKey);
  const nums = Array.isArray(data?.seasons)
    ? data.seasons
        .map((s) => s?.season_number)
        .filter((n): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0)
        .slice(0, MAX_SEASONS)
    : [];

  setCached(seasonNumsCache, tvId, nums);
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
  const data = await tmdbGet<SeasonRes>(
    `/tv/${tvId}/season/${seasonNumber}`,
    apiKey,
  );
  if (!data || !Array.isArray(data.episodes)) {
    setCached(seasonIndexCache, cacheKey, null);
    return null;
  }

  const byNum = new Map<number, string>();
  const byTitle = new Map<string, string>();
  for (const ep of data.episodes) {
    // Only native 16:9 episode still_path URLs — never portrait posters.
    if (typeof ep?.still_path !== "string" || !ep.still_path.startsWith("/")) {
      continue;
    }
    const stillUrl = `${TMDB_IMG_BASE}${ep.still_path}`;
    if (typeof ep.episode_number === "number" && Number.isInteger(ep.episode_number)) {
      byNum.set(ep.episode_number, stillUrl);
    }
    const tKey = norm(ep.name);
    if (tKey && !byTitle.has(tKey)) {
      byTitle.set(tKey, stillUrl);
    }
  }

  const index: SeasonIndex = { byNum, byTitle };
  setCached(seasonIndexCache, cacheKey, index);
  return index;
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
    const showTitle =
      typeof body?.showTitle === "string" ? body.showTitle.trim() : "";
    const rawEpisodes = Array.isArray(body?.episodes) ? body.episodes : [];

    if (!showTitle || !rawEpisodes.length) {
      return NextResponse.json({ stills: {} });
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

    const tvId = await resolveShowId(showTitle, apiKey);
    if (!tvId) {
      return NextResponse.json({ stills: {} });
    }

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
      const results = await Promise.all(
        toFetch.map(async (n) => ({
          n,
          idx: await fetchSeasonIndex(tvId, n, apiKey),
        })),
      );
      for (const { n, idx } of results) {
        if (idx) seasonIndices.set(n, idx);
      }
    };

    await loadSeasons(Array.from(requestedSeasons));

    const stills: Record<string, string> = {};
    const unresolved: EpisodeQuery[] = [];

    const matchInMap = (ep: EpisodeQuery): string => {
      const key = norm(ep.name);
      // 1. Exact season + episode number match
      if (
        ep.season !== null &&
        ep.season !== undefined &&
        ep.episode !== null &&
        ep.episode !== undefined
      ) {
        const byNum = seasonIndices.get(ep.season)?.byNum.get(ep.episode);
        if (byNum) return byNum;
      }
      // 2. Normalized title match in requested season (if provided)
      if (ep.season !== null && ep.season !== undefined && key) {
        const bySeasonTitle = seasonIndices.get(ep.season)?.byTitle.get(key);
        if (bySeasonTitle) return bySeasonTitle;
      }
      // 3. Season 0 specials match by normalized title
      if (key) {
        const special = seasonIndices.get(0)?.byTitle.get(key);
        if (special) return special;
      }
      return "";
    };

    for (const ep of episodes) {
      const hit = matchInMap(ep);
      if (hit) {
        stills[norm(ep.name)] = hit;
      } else {
        unresolved.push(ep);
      }
    }

    // If any episodes remain unmatched, fetch remaining seasons to match by title.
    if (unresolved.length > 0) {
      const allSeasons = await fetchShowSeasonNumbers(tvId, apiKey);
      const remaining = allSeasons.filter((n) => !seasonIndices.has(n));
      await loadSeasons(remaining);

      for (const ep of unresolved) {
        const key = norm(ep.name);
        if (!key) continue;
        for (const idx of seasonIndices.values()) {
          const hit = idx.byTitle.get(key);
          if (hit) {
            stills[key] = hit;
            break;
          }
        }
      }
    }

    return NextResponse.json({ stills });
  } catch {
    return NextResponse.json({ stills: {} });
  }
}
