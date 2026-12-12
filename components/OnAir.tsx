"use client";

import { memo } from "react";
import { ArrowUpRight } from "lucide-react";
import { Button, buttonVariants } from "./ui/button";
import { Skeleton } from "./ui/skeleton";
import { Thumb } from "./Thumb";
import type { ArtMap } from "@/lib/art";
import { artPoster, thumbFor } from "@/lib/art";
import type { CurrentResponse, Episode } from "@/lib/api";
import { cn, code, fmtTime, minsWord } from "@/lib/utils";

type Props = {
  slug: string;
  showName: string;
  chIndex: number;
  current: CurrentResponse | null;
  schedule: Episode[];
  bump: string;
  art: ArtMap;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  now: number | null;
};

const streamUrl = (slug: string) =>
  `https://www.adultswim.com/streams/${encodeURIComponent(slug)}`;

// The on-now hero, the bumper (break) state, loading and error states.
const OnAir = memo(function OnAir({
  slug,
  showName,
  chIndex,
  current,
  schedule,
  bump,
  art,
  loading,
  error,
  onRetry,
  now,
}: Props) {
  const chLine = (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-2">
      <span className="text-ink">Ch {String(chIndex + 1).padStart(2, "0")}</span>
      <span>{showName}</span>
    </p>
  );

  if (error && !current) {
    return (
      <section aria-label="On now" className="border-b border-line py-16 text-center">
        <p className="text-[14px] text-ink-2">Couldn&rsquo;t load this channel.</p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      </section>
    );
  }

  if (loading && !current) {
    return (
      <section aria-label="On now" className="border-b border-line pb-10 pt-8">
        {chLine}
        <Skeleton className="mt-10 h-3.5 w-16" />
        <Skeleton className="mt-4 h-16 w-full max-w-xl" />
        <Skeleton className="mt-5 h-4 w-72" />
        <Skeleton className="mt-6 h-4 w-full max-w-lg" />
        <Skeleton className="mt-10 h-0.5 w-full max-w-xl" />
        <div className="mt-3 flex max-w-xl justify-between">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-24" />
        </div>
      </section>
    );
  }

  const np = current?.now_playing;

  if (!np) {
    // Bumper: nothing on air right now
    const up = schedule.find((e) => e.startTime > (now ?? Date.now())) ?? null;
    const mins = up && now ? Math.ceil((up.startTime - now) / 60000) : null;
    return (
      <section
        key={`bump-${slug}`}
        aria-label="On now"
        className="tune-in border-b border-line pb-12 pt-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {chLine}
          <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-2">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-[2px] border border-ink-3"
            />
            On a break
          </span>
        </div>
        <p className="mt-10 max-w-[22ch] text-balance text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-[1.04] tracking-tight">
          {bump}
        </p>
        {up ? (
          <p className="mt-6 max-w-[52ch] text-[14px] leading-relaxed text-ink-2">
            Back at{" "}
            <span className="font-mono font-medium text-ink">
              {fmtTime(up.startTime)}
            </span>{" "}
            with <span className="font-medium text-ink">{up.episodeName}</span>
            {mins !== null && mins > 0 && (
              <span className="font-mono text-ink-3"> (in {minsWord(mins)})</span>
            )}
          </p>
        ) : (
          <p className="mt-6 text-[14px] text-ink-2">
            Nothing is scheduled on this channel right now.
          </p>
        )}
        <a
          href={streamUrl(slug)}
          target="_blank"
          rel="noopener"
          className={cn(buttonVariants(), "mt-8 self-start")}
        >
          Watch live <ArrowUpRight />
          <span className="sr-only">(opens adultswim.com in a new tab)</span>
        </a>
      </section>
    );
  }

  const start = np.startTime;
  const end = start + np.duration * 60000;
  const t = now ?? Date.now();
  const pct = Math.min(100, Math.max(0, ((t - start) / (end - start)) * 100));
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
      className="tune-in border-b border-line pb-10 pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {chLine}
        <span className="inline-flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink">
          <span
            aria-hidden="true"
            className="size-1.5 animate-blink rounded-[2px] bg-accent"
          />
          On air
        </span>
      </div>

      <div
        className={cn(
          "mt-8 grid gap-10",
          poster && "lg:grid-cols-[minmax(0,1fr)_180px]",
        )}
      >
        <div className="min-w-0">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-3">
            On now
          </p>
          <h1 className="mt-3 text-balance text-[clamp(2.25rem,5.5vw,3.75rem)] font-semibold leading-[0.98] tracking-tight">
            {np.episodeName}
          </h1>
          <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px] tabular-nums text-ink-2">
            <span className="text-ink">
              {fmtTime(start)} – {fmtTime(end)}
            </span>
            {c && (
              <>
                <span aria-hidden="true" className="text-ink-3">
                  ·
                </span>
                <span>{c}</span>
              </>
            )}
            <span aria-hidden="true" className="text-ink-3">
              ·
            </span>
            <span>{np.duration} min</span>
          </p>
          {hasDesc && (
            <p className="mt-5 max-w-[62ch] text-[14px] leading-relaxed text-ink-2">
              {np.description}
            </p>
          )}

          <div className="mt-8 max-w-xl">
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
                className="h-full origin-left bg-accent transition-transform duration-1000 ease-linear"
                style={{ transform: `scaleX(${(pct / 100).toFixed(4)})` }}
              />
            </div>
            <div className="mt-2.5 flex justify-between font-mono text-[11px] tabular-nums text-ink-3">
              <span className="text-ink-2">
                {minsLeft > 0 ? `${minsLeft} min left` : "Wrapping up"}
              </span>
              <span>Ends {fmtTime(end)}</span>
            </div>
          </div>
        </div>
        {poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            decoding="async"
            className="hidden aspect-[2/3] w-full rounded-md border border-line object-cover lg:block"
          />
        )}
      </div>

      <div className="mt-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <a
          href={streamUrl(slug)}
          target="_blank"
          rel="noopener"
          className={cn(buttonVariants(), "self-start md:self-auto")}
        >
          Watch live <ArrowUpRight />
          <span className="sr-only">(opens adultswim.com in a new tab)</span>
        </a>
        {upNext && (
          <div className="flex min-w-0 items-center gap-4 rounded-md border border-line-strong p-3">
            <div className="shrink-0">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-3">
                Up next
              </p>
              <p className="mt-1 font-mono text-[13px] font-medium tabular-nums">
                {fmtTime(upNext.startTime)}
              </p>
            </div>
            {thumb && <Thumb src={thumb} className="aspect-video w-24" />}
            <div className="min-w-0 text-[13px] font-medium leading-snug">
              {upNext.episodeName}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});

export default OnAir;
