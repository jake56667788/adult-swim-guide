"use client";

import { memo } from "react";
import { ArrowUpRight, TvMinimal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Thumb } from "./Thumb";
import type { ArtMap } from "@/lib/art";
import { artPoster, thumbFor } from "@/lib/art";
import type { CurrentResponse, Episode } from "@/lib/api";
import { useTimeZone } from "@/lib/tz";
import { cn, code, fmtTime, minsWord } from "@/lib/utils";

type Props = {
  slug: string;
  showName: string;
  chLabel: string;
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
    <Button size="sm" asChild>
      <a href={streamUrl(slug)} target="_blank" rel="noopener">
        Watch live
        <ArrowUpRight className="!size-3.5" />
      </a>
    </Button>
  );
}

/* Mono kicker line above the title: live flag, channel number, show name. */
function Kicker({
  showName,
  chLabel,
  live,
  endsAt,
}: {
  showName: string;
  chLabel: string;
  live: boolean;
  endsAt?: string;
}) {
  return (
    <div className="flex items-center gap-3 whitespace-nowrap font-mono text-[11px] font-medium uppercase tracking-[0.14em]">
      {live ? (
        <span className="inline-flex items-center gap-1.5 text-live">
          <span
            aria-hidden="true"
            className="live-dot size-1.5 shrink-0 rounded-full bg-live"
          />
          On air
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <span
            aria-hidden="true"
            className="size-1.5 shrink-0 rounded-full bg-muted-foreground/50"
          />
          Off air
        </span>
      )}
      <span aria-hidden="true" className="text-muted-foreground/40">
        /
      </span>
      {chLabel && <span className="text-foreground/80">CH {chLabel}</span>}
      {chLabel && (
        <span aria-hidden="true" className="text-muted-foreground/40">
          /
        </span>
      )}
      <span className="truncate text-muted-foreground">{showName}</span>
      {endsAt && (
        <span className="ml-auto hidden shrink-0 tabular-nums text-muted-foreground/70 sm:block">
          Ends {endsAt}
        </span>
      )}
    </div>
  );
}

const OnAir = memo(function OnAir({
  slug,
  showName,
  chLabel,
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
      <section aria-label="On now" className="border-b border-border pb-10 pt-8">
        <Kicker showName={showName} chLabel={chLabel} live={false} />
        <h1 className="mt-5 flex items-center gap-3 font-display text-2xl leading-tight md:text-3xl">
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
      <section aria-label="On now" aria-busy="true" className="pb-10 pt-8">
        <Skeleton className="h-3.5 w-48" />
        <Skeleton className="mt-6 h-16 w-full max-w-2xl" />
        <Skeleton className="mt-4 h-3 w-56" />
        <Skeleton className="mt-8 h-3.5 w-full max-w-lg" />
        <Skeleton className="mt-2 h-3.5 w-1/2" />
        <Skeleton className="mt-10 h-[3px] w-full max-w-md" />
        <Skeleton className="mt-3 h-2.5 w-40" />
      </section>
    );
  }

  const np = current?.now_playing;

  if (!np) {
    const up = schedule.find((e) => e.startTime > (now ?? Date.now())) ?? null;
    const mins = up && now ? Math.ceil((up.startTime - now) / 60000) : null;
    return (
      <section aria-label="On now" className="border-b border-border pb-10 pt-8">
        <Kicker showName={showName} chLabel={chLabel} live={false} />
        <h1 className="mt-5 font-display text-4xl leading-[1.05] md:text-5xl">
          On a break
        </h1>
        {up ? (
          <p className="mt-4 max-w-[56ch] text-sm leading-relaxed text-muted-foreground">
            Back at{" "}
            <span className="font-medium text-foreground tabular-nums">
              {fmtTime(up.startTime, tz)}
            </span>{" "}
            with{" "}
            <span className="font-medium text-foreground">{up.episodeName}</span>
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
  const poster = current?.poster || artPoster(art, slug);
  const hasDesc =
    np.description && np.description !== "No description available.";
  const c = code(np.seasonNumber, np.episodeNumber);
  const upNext = current?.up_next ?? null;
  const thumb = upNext ? thumbFor(art, slug, upNext) : "";

  return (
    <section aria-label="On now" aria-busy={loading} className="pb-10 pt-8">
      <Kicker
        showName={showName}
        chLabel={chLabel}
        live
        endsAt={fmtTime(end, tz)}
      />

      <h1 className="mt-5 font-display text-[clamp(2.75rem,7vw,4.75rem)] leading-[0.95] text-balance">
        {np.episodeName}
      </h1>

      <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs uppercase tracking-[0.1em] tabular-nums text-muted-foreground">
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
              className="h-[3px] rounded-none bg-white/10 [&>div]:rounded-none [&>div]:bg-live"
            />
            <div className="mt-3 flex justify-between font-mono text-[10px] uppercase tracking-[0.12em] tabular-nums text-muted-foreground">
              <span className={cn(minsLeft > 0 && "text-live")}>
                {minsLeft > 0 ? `${minsLeft} min left` : "Wrapping up"}
              </span>
              <span>Ends {fmtTime(end, tz)}</span>
            </div>
          </div>

          {upNext && (
            <div className="mt-8 border-t border-border pt-4">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                Up next
              </p>
              <div className="mt-3 flex min-w-0 items-center gap-3">
                {thumb ? (
                  <Thumb src={thumb} className="aspect-video w-24" />
                ) : null}
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium leading-snug">
                    {upNext.episodeName}
                  </p>
                  <p className="mt-1 font-mono text-xs tabular-nums text-muted-foreground">
                    {fmtTime(upNext.startTime, tz)}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 flex items-center gap-4">
            <WatchLiveButton slug={slug} />
            <p className="hidden font-mono text-[11px] lowercase tracking-wide text-muted-foreground/60 sm:block">
              on adultswim.com
            </p>
          </div>
        </div>
        {poster && (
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
