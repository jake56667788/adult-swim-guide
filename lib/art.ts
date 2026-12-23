import { CHANNEL_META } from "./meta";
import type { Episode } from "./api";

export type ArtEntry = {
  poster: string;
  eps: Record<string, string>;
  epsFull: Record<string, string>;
};
export type ArtMap = Record<string, ArtEntry | undefined>;

export const norm = (s?: string | null) =>
  String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

const cache: ArtMap = {};
const inflight: Record<string, Promise<ArtEntry | undefined> | undefined> = {};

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

export function artPoster(store: ArtMap, slug: string) {
  return store[slug]?.poster ?? "";
}

export function thumbFor(store: ArtMap, slug: string, ep: Episode) {
  return store[slug]?.eps[norm(ep.episodeName)] ?? "";
}

export function thumbFullFor(store: ArtMap, slug: string, ep: Episode) {
  const key = norm(ep.episodeName);
  return store[slug]?.epsFull[key] ?? store[slug]?.eps[key] ?? "";
}
