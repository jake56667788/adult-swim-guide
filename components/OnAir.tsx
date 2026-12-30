"use client";

import { memo, useEffect, useState } from "react";
import { ArrowUpRight, TvMinimal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Thumb } from "./Thumb";
import type { ArtMap } from "@/lib/art";
import { artPoster, thumbFor } from "@/lib/art";
import type { CurrentResponse, Episode } from "@/lib/api";
import { formatTitle } from "@/lib/meta";
import { useTimeZone } from "@/lib/tz";
import { cn, code, fmtTime, https, minsWord } from "@/lib/utils";

type Props = {
  slug: string;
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

function WatchLiveButton({ slug }: { slug: string }) {
  return (
    <Button size="sm" className="h-10 px-4 sm:h-8 sm:px-3" asChild>
      <a href={streamUrl(slug)} target="_blank" rel="noopener">
        Watch live
        <ArrowUpRight className="!size-3.5" />
      </a>
    </Button>
  );
}

const OnAir = memo(function OnAir({
  slug,
  current,
  schedule,
  art,
  loading,
  error,
  onRetry,
  now,
}: Props) {
  const { timeZone: tz } = useTimeZone();
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (error && !current) {
    return (
      <section
        aria-label="On now"
        className="min-h-[340px] border-b border-border pb-10 pt-8 lg:min-h-[420px]"
      >
        <h1 className="flex items-center gap-3 font-semibold tracking-tight text-2xl leading-tight md:text-3xl">
          <TvMinimal className="size-6 text-muted-foreground" />
          Couldn&rsquo;t load this channel
        </h1>
        <p className="mt-3 max-w-[48ch] text-sm leading-relaxed text-muted-foreground">
          Check your connection and try again.
        </p>
        <div className="mt-6">
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      </section>
    );
  }

  if (loading && !current) {
    return (
      <section
        aria-label="On now"
        aria-busy="true"
        className="min-h-[340px] pb-10 pt-8 lg:min-h-[420px]"
      >
        <Skeleton className="h-12 w-full max-w-2xl sm:h-16" />
        <Skeleton className="mt-5 h-3.5 w-56" />
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_190px]">
          <div className="min-w-0">
            <Skeleton className="h-3.5 w-full max-w-lg" />
            <Skeleton className="mt-2 h-3.5 w-2/3 max-w-md" />
            <div className="mt-8 max-w-md">
              <Skeleton className="h-[3px] w-full" />
              <div className="mt-3 flex justify-between">
                <Skeleton className="h-2.5 w-20" />
                <Skeleton className="h-2.5 w-24" />
              </div>
            </div>
            <Skeleton className="mt-8 h-[76px] w-full max-w-md rounded-lg" />
            <Skeleton className="mt-8 h-10 w-28 rounded-md sm:h-8" />
          </div>
          <Skeleton className="hidden aspect-[2/3] w-full lg:block" />
        </div>
      </section>
    );
  }

  const np = current?.now_playing;

  if (!np) {
    const up = schedule.find((e) => e.startTime > (now ?? Date.now())) ?? null;
    const mins = up && now ? Math.ceil((up.startTime - now) / 60000) : null;
    return (
      <section
        aria-label="On now"
        className="min-h-[340px] border-b border-border pb-10 pt-8 lg:min-h-[420px]"
      >
        <h1 className="font-semibold tracking-tight text-4xl leading-[1.05] md:text-5xl">
          On a break
        </h1>
        {up ? (
          <p className="mt-4 max-w-[56ch] text-sm leading-relaxed text-muted-foreground">
            Back at{" "}
            <span className="font-medium text-foreground tabular-nums">
              {fmtTime(up.startTime, tz)}
            </span>{" "}
            with{" "}
            <span className="font-medium text-foreground">{formatTitle(up.episodeName)}</span>
            {mins !== null && mins > 0 && <> (in {minsWord(mins)})</>}
          </p>
        ) : (
          <p className="mt-4 max-w-[56ch] text-sm leading-relaxed text-muted-foreground">
            Nothing scheduled right now.
          </p>
        )}
        <div className="mt-7">
          <WatchLiveButton slug={slug} />
        </div>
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
  const poster = https(current?.poster) || artPoster(art, slug);
  const hasDesc =
    np.description && np.description !== "No description available.";
  const c = code(np.seasonNumber, np.episodeNumber);
  const upNext = current?.up_next ?? null;
  const thumb = upNext ? thumbFor(art, slug, upNext) : "";

  return (
    <section
      aria-label="On now"
      aria-busy={loading}
      className="min-h-[340px] pb-10 pt-8 lg:min-h-[420px]"
    >
      <h1 className="font-semibold tracking-tight text-[clamp(2rem,7vw,4.75rem)] leading-[1.02] break-words text-balance">
        {formatTitle(np.episodeName)}
      </h1>

      <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-muted-foreground">
        <span>
          {fmtTime(start, tz)} &ndash; {fmtTime(end, tz)}
        </span>
        {c && (
          <>
            <span aria-hidden="true" className="text-muted-foreground/40">
              /
            </span>
            <span>{c}</span>
          </>
        )}
        <span aria-hidden="true" className="text-muted-foreground/40">
          /
        </span>
        <span>{np.duration} min</span>
      </p>

      <div
        className={cn(
          "mt-8 grid gap-8",
          poster && "lg:grid-cols-[minmax(0,1fr)_190px]",
        )}
      >
        <div className="min-w-0">
          {hasDesc && (
            <p className="max-w-[58ch] text-[13px] leading-relaxed text-muted-foreground">
              {np.description}
            </p>
          )}

          <div className="mt-8 max-w-md">
            <Progress
              value={pct}
              aria-label="Episode progress"
              className="h-[3px] rounded-lg bg-white/10 [&>div]:rounded-lg [&>div]:bg-foreground"
            />
            <div className="mt-3 flex justify-between font-mono text-[10px] tabular-nums text-muted-foreground">
              <span>
                {minsLeft > 0 ? `${minsLeft} min left` : "Wrapping up"}
              </span>
              <span>Ends {fmtTime(end, tz)}</span>
            </div>
          </div>

          {upNext && (
            <div className="mt-8 flex max-w-md min-w-0 items-center gap-3 rounded-lg border border-border bg-card p-3 sm:gap-4">
              {thumb ? (
                <Thumb
                  src={thumb}
                  eager
                  width={250}
                  height={140}
                  className="aspect-video w-20 shrink-0 rounded-md sm:w-28"
                />
              ) : null}
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  Up next &middot;{" "}
                  <span className="tabular-nums">
                    {fmtTime(upNext.startTime, tz)}
                  </span>
                </p>
                <p className="mt-1 text-sm font-medium leading-snug text-balance">
                  {formatTitle(upNext.episodeName)}
                </p>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center gap-4">
            <WatchLiveButton slug={slug} />
            <p className="hidden font-mono text-[11px] lowercase text-muted-foreground/60 sm:block">
              on adultswim.com
            </p>
          </div>
        </div>
        {poster && isDesktop && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            decoding="async"
            className="hidden aspect-[2/3] w-full border border-border object-cover lg:block"
          />
        )}
      </div>
    </section>
  );
});

export default OnAir;
