import { CHANNEL_META } from "./meta";
import type { Episode } from "./api";

export type ArtEntry = { poster: string; eps: Record<string, string> };
export type ArtMap = Record<string, ArtEntry | undefined>;

export const norm = (s?: string | null) =>
  String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

const inflight: Record<string, Promise<void> | undefined> = {};

const httpsUrl = (u: unknown) =>
  typeof u === "string" ? u.replace(/^http:/, "https:") : "";

// TVMaze artwork, loaded straight from the browser (optional, never blocks the guide)
export function loadArt(slug: string, store: ArtMap): Promise<void> {
  const m = CHANNEL_META[slug];
  if (!m?.tv) return Promise.resolve();
  // Already loaded: nothing to do.
  if (store[slug]) return Promise.resolve();
  // Already loading: hand back the same promise so the caller updates after it finishes.
  if (inflight[slug]) return inflight[slug] as Promise<void>;

  const p = (async () => {
    try {
      const [info, eps] = await Promise.all([
        fetch(`https://api.tvmaze.com/shows/${m.tv}`).then((r) => {
          if (!r.ok) throw new Error(`tvmaze ${r.status}`);
          return r.json();
        }),
        fetch(`https://api.tvmaze.com/shows/${m.tv}/episodes`).then((r) => {
          if (!r.ok) throw new Error(`tvmaze ${r.status}`);
          return r.json();
        }),
      ]);
      const entry: ArtEntry = { poster: "", eps: {} };
      entry.poster = httpsUrl(info?.image?.original || info?.image?.medium);
      for (const e of eps ?? []) {
        if (e?.name && e?.image) {
          entry.eps[norm(e.name)] = httpsUrl(
            e.image.medium || e.image.original,
          );
        }
      }
      // Only a successful load is stored, so a failed one is retried on the next call.
      store[slug] = entry;
    } catch {
      /* artwork is optional; the next call will try again */
    } finally {
      inflight[slug] = undefined;
    }
  })();
  inflight[slug] = p;
  return p;
}

export function artPoster(store: ArtMap, slug: string) {
  return store[slug]?.poster ?? "";
}

export function thumbFor(store: ArtMap, slug: string, ep: Episode) {
  return store[slug]?.eps[norm(ep.episodeName)] ?? "";
}
