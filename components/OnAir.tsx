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
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-2">
      <span className="text-ink">{showName}</span>
      <span className="text-ink-3">·</span>
      <span className="text-ink-3">Ch {String(chIndex + 1).padStart(2, "0")}</span>
    </p>
  );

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
        {chLine}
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
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {chLine}
          <span className="inline-flex items-center gap-2 text-[11px] text-ink-2">
            <span aria-hidden="true" className="size-1.5 rounded-full border border-ink-3" />
            Break
          </span>
        </div>
        <p className="mt-8 max-w-[20ch] text-balance text-[clamp(1.75rem,4.5vw,2.75rem)] font-semibold leading-[1.05] tracking-tight">
          {bump}
        </p>
        {up ? (
          <p className="mt-5 max-w-[48ch] text-[13px] leading-relaxed text-ink-2">
            Back at <span className="text-ink">{fmtTime(up.startTime)}</span> with{" "}
            <span className="text-ink">{up.episodeName}</span>
            {mins !== null && mins > 0 && (
              <span className="text-ink-3"> (in {minsWord(mins)})</span>
            )}
          </p>
        ) : (
          <p className="mt-5 text-[13px] text-ink-2">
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
      className="tune-in border-b border-line pb-8 pt-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {chLine}
        <span className="inline-flex items-center gap-2 text-[11px] text-ink">
          <span aria-hidden="true" className="size-1.5 animate-blink rounded-full bg-accent" />
          On air
        </span>
      </div>

      <div
        className={cn(
          "mt-7 grid gap-8",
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
              {fmtTime(start)} – {fmtTime(end)}
            </span>
            {c && (
              <>
                <span aria-hidden="true" className="text-ink-3">·</span>
                <span>{c}</span>
              </>
            )}
            <span aria-hidden="true" className="text-ink-3">·</span>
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
                className="h-full origin-left bg-accent transition-transform duration-1000 ease-linear"
                style={{ transform: `scaleX(${(pct / 100).toFixed(4)})` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] tabular-nums text-ink-3">
              <span>{minsLeft > 0 ? `${minsLeft} min left` : "Wrapping up"}</span>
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
            className="hidden aspect-[2/3] w-full rounded border border-line object-cover lg:block"
          />
        )}
      </div>

      <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <a
          href={streamUrl(slug)}
          target="_blank"
          rel="noopener"
          className={cn(buttonVariants({ size: "sm" }), "self-start md:self-auto")}
        >
          Watch live <ArrowUpRight className="size-3.5" />
        </a>
        {upNext && (
          <div className="flex min-w-0 items-center gap-3 rounded-lg border border-line-strong p-2.5">
            <div className="shrink-0">
              <p className="text-[10px] uppercase tracking-wider text-ink-3">Up next</p>
              <p className="mt-0.5 text-[12px] font-medium tabular-nums">
                {fmtTime(upNext.startTime)}
              </p>
            </div>
            {thumb && <Thumb src={thumb} className="aspect-video w-20 rounded" />}
            <div className="min-w-0 text-[12px] font-medium leading-snug">
              {upNext.episodeName}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});

export default OnAir;
