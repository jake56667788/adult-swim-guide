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
  if (!m?.tv || store[slug] || inflight[slug]) return Promise.resolve();
  const entry: ArtEntry = { poster: "", eps: {} };
  store[slug] = entry;
  const p = (async () => {
    try {
      const [info, eps] = await Promise.all([
        fetch(`https://api.tvmaze.com/shows/${m.tv}`).then((r) => r.json()),
        fetch(`https://api.tvmaze.com/shows/${m.tv}/episodes`).then((r) =>
          r.json(),
        ),
      ]);
      entry.poster = httpsUrl(info?.image?.original || info?.image?.medium);
      for (const e of eps ?? []) {
        if (e?.name && e?.image) {
          entry.eps[norm(e.name)] = httpsUrl(
            e.image.medium || e.image.original,
          );
        }
      }
    } catch {
      /* artwork is optional */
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
