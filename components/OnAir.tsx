"use client";

import { memo } from "react";
import { ArrowUpRight, TvMinimal } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

/* Mono kicker line above the title: colored dot, channel number, show name. */
function Kicker({
  showName,
  chLabel,
  live,
}: {
  showName: string;
  chLabel: string;
  live: boolean;
}) {
  return (
    <CardDescription className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em]">
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          live ? "bg-[var(--channel)]" : "bg-muted-foreground/50",
        )}
      />
      {chLabel && <span className="text-foreground/80">CH {chLabel}</span>}
      {chLabel && (
        <span aria-hidden="true" className="text-muted-foreground/40">
          /
        </span>
      )}
      <span className="truncate text-muted-foreground">{showName}</span>
    </CardDescription>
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
      <section aria-label="On now" className="pb-6 pt-6">
        <Card>
          <CardHeader>
            <Kicker showName={showName} chLabel={chLabel} live={false} />
            <CardTitle className="flex items-center gap-2 text-xl tracking-tight">
              <TvMinimal className="size-4 text-muted-foreground" />
              Couldn&rsquo;t load this channel
            </CardTitle>
            <CardDescription className="max-w-[48ch] leading-relaxed">
              Check your connection and try again.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          </CardFooter>
        </Card>
      </section>
    );
  }

  if (loading && !current) {
    return (
      <section aria-label="On now" className="pb-4 pt-6" aria-busy="true">
        <Card>
          <CardHeader className="gap-2.5">
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="h-9 w-full max-w-md" />
            <Skeleton className="h-3 w-56" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-3.5 w-full max-w-lg" />
            <Skeleton className="mt-2 h-3.5 w-1/2" />
            <Skeleton className="mt-8 h-1 w-full max-w-md rounded-full" />
            <Skeleton className="mt-2.5 h-2.5 w-40" />
          </CardContent>
          <CardFooter>
            <Skeleton className="h-8 w-28 rounded-md" />
          </CardFooter>
        </Card>
      </section>
    );
  }

  const np = current?.now_playing;

  if (!np) {
    const up = schedule.find((e) => e.startTime > (now ?? Date.now())) ?? null;
    const mins = up && now ? Math.ceil((up.startTime - now) / 60000) : null;
    return (
      <section aria-label="On now" className="pb-4 pt-6">
        <Card>
          <CardHeader className="gap-2">
            <Kicker showName={showName} chLabel={chLabel} live={false} />
            <CardTitle className="text-2xl tracking-tight">On a break</CardTitle>
            {up ? (
              <CardDescription className="max-w-[56ch] leading-relaxed">
                Back at{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {fmtTime(up.startTime, tz)}
                </span>{" "}
                with{" "}
                <span className="font-medium text-foreground">
                  {up.episodeName}
                </span>
                {mins !== null && mins > 0 && <> (in {minsWord(mins)})</>}
              </CardDescription>
            ) : (
              <CardDescription>Nothing scheduled right now.</CardDescription>
            )}
            <CardAction>
              <Badge
                variant="outline"
                className="rounded-full font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground"
              >
                Intermission
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter>
            <WatchLiveButton slug={slug} />
          </CardFooter>
        </Card>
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
    <section aria-label="On now" aria-busy={loading} className="pb-4 pt-6">
      <Card>
        <CardHeader className="gap-2">
          <Kicker showName={showName} chLabel={chLabel} live />
          <CardTitle className="text-3xl leading-[1.12] tracking-tight text-balance md:text-4xl">
            {np.episodeName}
          </CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs tabular-nums text-muted-foreground">
            <span>
              {fmtTime(start, tz)} &ndash; {fmtTime(end, tz)}
            </span>
            {c && <span>{c}</span>}
            <span>{np.duration} min</span>
          </CardDescription>
          <CardAction>
            <Badge
              variant="outline"
              className="gap-1.5 rounded-full font-mono text-[10px] font-medium uppercase tracking-[0.12em]"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-[var(--channel)]"
              />
              On air
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div
            className={cn(
              "grid gap-6",
              poster && "lg:grid-cols-[minmax(0,1fr)_170px]",
            )}
          >
            <div className="min-w-0">
              {hasDesc && (
                <p className="max-w-[58ch] text-[13px] leading-relaxed text-muted-foreground">
                  {np.description}
                </p>
              )}

              <div className="mt-7 max-w-md">
                <Progress
                  value={pct}
                  aria-label="Episode progress"
                  className="h-1 bg-muted/60 [&>div]:bg-[var(--channel)]"
                />
                <div className="mt-2.5 flex justify-between font-mono text-[10px] uppercase tracking-[0.12em] tabular-nums text-muted-foreground">
                  <span>
                    {minsLeft > 0 ? `${minsLeft} min left` : "Wrapping up"}
                  </span>
                  <span>Ends {fmtTime(end, tz)}</span>
                </div>
              </div>

              {upNext && (
                <div className="mt-7 border-t border-border pt-4">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                    Up next
                  </p>
                  <div className="mt-2.5 flex min-w-0 items-center gap-3">
                    {thumb ? (
                      <Thumb src={thumb} className="aspect-video w-24 rounded-md" />
                    ) : null}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium leading-snug">
                        {upNext.episodeName}
                      </p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                        {fmtTime(upNext.startTime, tz)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
            {poster && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={poster}
                alt=""
                decoding="async"
                className="hidden aspect-[2/3] w-full rounded-md border border-border object-cover lg:block"
              />
            )}
          </div>
        </CardContent>
        <CardFooter className="justify-between gap-4">
          <WatchLiveButton slug={slug} />
          <p className="hidden font-mono text-[11px] lowercase tracking-wide text-muted-foreground/60 sm:block">
            on adultswim.com
          </p>
        </CardFooter>
      </Card>
    </section>
  );
});

export default OnAir;
