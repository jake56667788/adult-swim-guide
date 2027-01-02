import { CHANNEL_META } from "./meta";
import type { Episode } from "./api";

export type ArtEntry = {
  poster: string;
  eps: Record<string, string>;
  epsFull: Record<string, string>;
  tmdbEps?: Record<string, string>;
};
export type ArtMap = Record<string, ArtEntry | undefined>;

export const norm = (s?: string | null) =>
  String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

const TMDB_MISS_RETRY_MS = 5 * 60 * 1000; // 5 minutes

const cache: ArtMap = {};
const inflight: Record<string, Promise<ArtEntry | undefined> | undefined> = {};
const tmdbQueried: Record<string, Map<string, number> | undefined> = {};
const tmdbInflight: Record<string, Promise<boolean> | undefined> = {};
const tmdbPending: Record<
  string,
  { showTitle: string; episodes: Map<string, Episode>; store: ArtMap } | undefined
> = {};

const httpsUrl = (u: unknown) =>
  typeof u === "string" ? u.replace(/^http:/, "https:") : "";

// TVMaze artwork, loaded straight from the browser (optional, never blocks the guide)
export function loadArt(slug: string, store: ArtMap): Promise<void> {
  const m = CHANNEL_META[slug];
  if (!m?.tv) return Promise.resolve();

  // Already loaded in this caller's store: nothing to do.
  if (store[slug]) return Promise.resolve();

  // Already cached at module level (e.g. across `/` -> `/[slug]` remounts): copy immediately.
  if (cache[slug]) {
    store[slug] = cache[slug];
    return Promise.resolve();
  }

  // Already loading: copy the resolved entry into THIS caller's store when it finishes.
  const existing = inflight[slug];
  if (existing) {
    return existing.then((entry) => {
      if (entry) store[slug] = entry;
    });
  }

  const p: Promise<ArtEntry | undefined> = (async () => {
    try {
      const res = await fetch(
        `https://api.tvmaze.com/shows/${m.tv}?embed=episodes`,
      );
      if (!res.ok) throw new Error(`tvmaze ${res.status}`);
      const info = await res.json();
      const eps = Array.isArray(info?._embedded?.episodes)
        ? info._embedded.episodes
        : [];
      const entry: ArtEntry = { poster: "", eps: {}, epsFull: {} };
      entry.poster = httpsUrl(info?.image?.original || info?.image?.medium);
      for (const e of eps) {
        if (e?.name && e?.image) {
          const key = norm(e.name);
          entry.eps[key] = httpsUrl(e.image.medium || e.image.original);
          entry.epsFull[key] = httpsUrl(e.image.original || e.image.medium);
        }
      }
      // Only a successful load is stored, so a failed one is retried on the next call.
      cache[slug] = entry;
      store[slug] = entry;
      return entry;
    } catch {
      /* artwork is optional; the next call will try again */
      return undefined;
    } finally {
      inflight[slug] = undefined;
    }
  })();
  inflight[slug] = p;
  return p.then(() => undefined);
}

/**
 * Server-side TMDB fallback for episodes missing TVMaze stills.
 * Queries POST /api/tmdb-stills so TMDB_API_KEY stays strictly server-side.
 */
export function loadTmdbFallbacks(
  slug: string,
  showTitle: string,
  episodes: Episode[],
  store: ArtMap,
): Promise<boolean> {
  if (!slug || !showTitle || !episodes.length) return Promise.resolve(false);

  const baseEntry = store[slug] ?? cache[slug];
  const queried = (tmdbQueried[slug] ??= new Map<string, number>());
  const now = Date.now();

  const missingMap = new Map<
    string,
    { name: string; season: number | null; episode: number | null }
  >();
  for (const ep of episodes) {
    const name = ep?.episodeName?.trim();
    if (!name) continue;
    const key = norm(name);
    if (!key) continue;
    if (baseEntry?.eps[key] || baseEntry?.tmdbEps?.[key]) {
      continue;
    }
    const lastQueried = queried.get(key);
    if (lastQueried !== undefined && now - lastQueried < TMDB_MISS_RETRY_MS) {
      continue;
    }
    if (!missingMap.has(key)) {
      missingMap.set(key, {
        name,
        season:
          typeof ep.seasonNumber === "number" ? ep.seasonNumber : null,
        episode:
          typeof ep.episodeNumber === "number" ? ep.episodeNumber : null,
      });
    }
  }

  if (tmdbInflight[slug]) {
    if (missingMap.size) {
      const pending = (tmdbPending[slug] ??= {
        showTitle,
        episodes: new Map<string, Episode>(),
        store,
      });
      pending.showTitle = showTitle;
      pending.store = store;
      for (const ep of episodes) {
        const key = norm(ep?.episodeName?.trim());
        if (key && missingMap.has(key) && !pending.episodes.has(key)) {
          pending.episodes.set(key, ep);
        }
      }
    }
    return tmdbInflight[slug] as Promise<boolean>;
  }

  if (!missingMap.size) return Promise.resolve(false);

  const p = (async () => {
    let anyAdded = false;
    let currentShowTitle = showTitle;
    let currentStore = store;
    let currentMissing = missingMap;

    try {
      while (currentMissing.size) {
        const keys = Array.from(currentMissing.keys());
        const batchNow = Date.now();
        for (const k of keys) queried.set(k, batchNow);

        try {
          const res = await fetch("/api/tmdb-stills", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              slug,
              showTitle: currentShowTitle,
              episodes: Array.from(currentMissing.values()),
            }),
          });
          if (!res.ok) throw new Error(`tmdb-stills ${res.status}`);
          const data = (await res.json()) as { stills?: Record<string, string> };
          const stills = data?.stills;

          if (stills && typeof stills === "object") {
            let added = false;
            const entry: ArtEntry = currentStore[slug] ??
              cache[slug] ?? { poster: "", eps: {}, epsFull: {} };
            const nextTmdb: Record<string, string> = { ...(entry.tmdbEps ?? {}) };

            for (const [k, url] of Object.entries(stills)) {
              if (typeof url === "string" && url.startsWith("https://")) {
                if (!nextTmdb[k]) {
                  nextTmdb[k] = url;
                  added = true;
                }
              }
            }

            if (added) {
              const updated: ArtEntry = { ...entry, tmdbEps: nextTmdb };
              cache[slug] = updated;
              currentStore[slug] = updated;
              anyAdded = true;
            }
          }
        } catch {
          // Allow immediate retry on a subsequent poll if the request itself failed.
          for (const k of keys) queried.delete(k);
        }

        const pending = tmdbPending[slug];
        if (!pending) break;
        tmdbPending[slug] = undefined;

        currentShowTitle = pending.showTitle;
        currentStore = pending.store;
        const latestEntry = currentStore[slug] ?? cache[slug];
        const nextNow = Date.now();
        const nextMissing = new Map<
          string,
          { name: string; season: number | null; episode: number | null }
        >();
        for (const ep of pending.episodes.values()) {
          const name = ep?.episodeName?.trim();
          if (!name) continue;
          const key = norm(name);
          if (!key) continue;
          if (latestEntry?.eps[key] || latestEntry?.tmdbEps?.[key]) continue;
          const lastQueried = queried.get(key);
          if (lastQueried !== undefined && nextNow - lastQueried < TMDB_MISS_RETRY_MS) {
            continue;
          }
          if (!nextMissing.has(key)) {
            nextMissing.set(key, {
              name,
              season:
                typeof ep.seasonNumber === "number" ? ep.seasonNumber : null,
              episode:
                typeof ep.episodeNumber === "number" ? ep.episodeNumber : null,
            });
          }
        }
        currentMissing = nextMissing;
      }
      return anyAdded;
    } finally {
      tmdbInflight[slug] = undefined;
    }
  })();

  tmdbInflight[slug] = p;
  return p;
}

export function artPoster(store: ArtMap, slug: string) {
  return store[slug]?.poster ?? "";
}

export function thumbFor(store: ArtMap, slug: string, ep: Episode) {
  const key = norm(ep.episodeName);
  return store[slug]?.eps[key] ?? store[slug]?.tmdbEps?.[key] ?? "";
}

export function thumbFullFor(store: ArtMap, slug: string, ep: Episode) {
  const key = norm(ep.episodeName);
  return (
    store[slug]?.epsFull[key] ??
    store[slug]?.eps[key] ??
    store[slug]?.tmdbEps?.[key] ??
    ""
  );
}
