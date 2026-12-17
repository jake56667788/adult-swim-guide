"use client";

import { memo } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button, buttonVariants } from "./ui/button";
import { Skeleton } from "./ui/skeleton";
import { Thumb } from "./Thumb";
import type { ArtMap } from "@/lib/art";
import { artPoster, thumbFor } from "@/lib/art";
import type { CurrentResponse, Episode } from "@/lib/api";
import { useTimeZone } from "@/lib/tz";
import { cn, code, fmtTime, minsWord } from "@/lib/utils";

type Props = {
  slug: string;
  showName: string;
  current: CurrentResponse | null;
  schedule: Episode[];
  art: ArtMap;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  now: number | null;
};

const streamUrl = (slug: string) =>
  `https://www.adultswim.com/streams/${encodeURIComponent(slug)}`;

const OnAir = memo(function OnAir({
  slug,
  showName,
  current,
  schedule,
  art,
  loading,
  error,
  onRetry,
  now,
}: Props) {
  const { timeZone: tz } = useTimeZone();

  if (error && !current) {
    return (
      <section aria-label="On now" className="border-b border-line py-14 text-center">
        <p className="text-[13px] text-ink-2">Couldn&rsquo;t load this channel.</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      </section>
    );
  }

  if (loading && !current) {
    return (
      <section aria-label="On now" className="border-b border-line pb-8 pt-7">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-8 h-3 w-14" />
        <Skeleton className="mt-3 h-12 w-full max-w-lg" />
        <Skeleton className="mt-4 h-3.5 w-64" />
        <Skeleton className="mt-5 h-3.5 w-full max-w-md" />
      </section>
    );
  }

  const np = current?.now_playing;

  if (!np) {
    const up = schedule.find((e) => e.startTime > (now ?? Date.now())) ?? null;
    const mins = up && now ? Math.ceil((up.startTime - now) / 60000) : null;
    return (
      <section
        key={`bump-${slug}`}
        aria-label="On now"
        className="tune-in border-b border-line pb-10 pt-7"
      >
        <p className="text-[12px] text-ink-2">{showName}</p>
        <p className="mt-6 text-[13px] text-ink-2">On a break</p>
        {up ? (
          <p className="mt-4 max-w-[48ch] text-[13px] leading-relaxed text-ink-2">
            Back at <span className="text-ink">{fmtTime(up.startTime, tz)}</span> with{" "}
            <span className="text-ink">{up.episodeName}</span>
            {mins !== null && mins > 0 && (
              <span className="text-ink-3"> (in {minsWord(mins)})</span>
            )}
          </p>
        ) : (
          <p className="mt-4 text-[13px] text-ink-2">
            Nothing scheduled right now.
          </p>
        )}
        <a
          href={streamUrl(slug)}
          target="_blank"
          rel="noopener"
          className={cn(buttonVariants({ size: "sm" }), "mt-6 self-start")}
        >
          Watch live <ArrowUpRight className="size-3.5" />
        </a>
      </section>
    );
  }

  const start = np.startTime;
  const end = start + np.duration * 60000;
  const t = now ?? Date.now();
  // Guard against zero-length entries so the progress ratio never divides by zero.
  const span = Math.max(1, end - start);
  const pct = Math.min(100, Math.max(0, ((t - start) / span) * 100));
  const minsLeft = Math.max(0, Math.ceil((end - t) / 60000));
  const poster = current?.poster || artPoster(art, slug);
  const hasDesc =
    np.description && np.description !== "No description available.";
  const c = code(np.seasonNumber, np.episodeNumber);
  const upNext = current?.up_next ?? null;
  const thumb = upNext ? thumbFor(art, slug, upNext) : "";

  return (
    <section
      key={slug}
      aria-label="On now"
      aria-busy={loading}
      className="tune-in border-b border-line pb-8 pt-7"
    >
      <p className="text-[12px] text-ink-2">{showName}</p>

      <div
        className={cn(
          "mt-6 grid gap-8",
          poster && "lg:grid-cols-[minmax(0,1fr)_160px]",
        )}
      >
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-ink-3">On now</p>
          <h1 className="mt-2 text-balance text-[clamp(1.85rem,4.5vw,2.85rem)] font-semibold leading-[1.02] tracking-tight">
            {np.episodeName}
          </h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] tabular-nums text-ink-2">
            <span className="text-ink">
              {fmtTime(start, tz)} &ndash; {fmtTime(end, tz)}
            </span>
            {c && (
              <>
                <span aria-hidden="true" className="text-ink-3">&middot;</span>
                <span>{c}</span>
              </>
            )}
            <span aria-hidden="true" className="text-ink-3">&middot;</span>
            <span>{np.duration} min</span>
          </p>
          {hasDesc && (
            <p className="mt-4 max-w-[58ch] text-[13px] leading-relaxed text-ink-2">
              {np.description}
            </p>
          )}

          <div className="mt-6 max-w-md">
            <div
              className="h-0.5 w-full overflow-hidden rounded-full bg-surface-2"
              role="progressbar"
              aria-label="Episode progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pct)}
              aria-valuetext={
                minsLeft > 0 ? `${minsWord(minsLeft)} left` : "Wrapping up"
              }
            >
              <div
                className="h-full origin-left bg-ink-2 transition-transform duration-1000 ease-linear"
                style={{ transform: `scaleX(${(pct / 100).toFixed(4)})` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] tabular-nums text-ink-3">
              <span>{minsLeft > 0 ? `${minsLeft} min left` : "Wrapping up"}</span>
              <span>Ends {fmtTime(end, tz)}</span>
            </div>
          </div>

          {upNext && (
            <div className="mt-7 flex min-w-0 items-center gap-3 rounded-lg border border-line p-3">
              {thumb ? (
                <Thumb src={thumb} className="aspect-video w-24 rounded" />
              ) : null}
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-ink-3">
                  Up next &middot; {fmtTime(upNext.startTime, tz)}
                </p>
                <p className="mt-1 truncate text-[13px] font-medium leading-snug">
                  {upNext.episodeName}
                </p>
              </div>
            </div>
          )}

          <a
            href={streamUrl(slug)}
            target="_blank"
            rel="noopener"
            className={cn(buttonVariants({ size: "sm" }), "mt-6 self-start")}
          >
            Watch live <ArrowUpRight className="size-3.5" />
          </a>
        </div>
        {poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            decoding="async"
            className="hidden aspect-[2/3] w-full rounded border border-line object-cover lg:block"
          />
        )}
      </div>
    </section>
  );
});

export default OnAir;
