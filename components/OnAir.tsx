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
      <section aria-label="On now" className="pb-4 pt-6">
        <Card>
          <CardHeader>
            <CardDescription className="flex items-center gap-2">
              <TvMinimal className="size-4" />
              Couldn&rsquo;t load this channel
            </CardDescription>
            <CardTitle className="text-base font-medium text-muted-foreground">
              Check your connection and try again.
            </CardTitle>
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
      <section aria-label="On now" className="pb-2 pt-6" aria-busy="true">
        <Card>
          <CardHeader>
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-8 w-full max-w-md" />
            <Skeleton className="h-4 w-56" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-3.5 w-full max-w-lg" />
            <Skeleton className="mt-2 h-3.5 w-1/2" />
            <Skeleton className="mt-8 h-2 w-full max-w-md rounded-full" />
            <Skeleton className="mt-3 h-3 w-24" />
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
      <section aria-label="On now" className="pb-2 pt-6">
        <Card>
          <CardHeader>
            <CardDescription>{showName}</CardDescription>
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
                {mins !== null && mins > 0 && (
                  <> (in {minsWord(mins)})</>
                )}
              </CardDescription>
            ) : (
              <CardDescription>Nothing scheduled right now.</CardDescription>
            )}
            <CardAction>
              <Badge variant="secondary" className="font-medium">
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
    <section aria-label="On now" aria-busy={loading} className="pb-2 pt-6">
      <Card>
        <CardHeader>
          <CardDescription className="text-[13px] font-medium text-foreground/80">
            {showName}
          </CardDescription>
          <CardTitle className="text-2xl leading-tight tracking-tight text-balance md:text-3xl">
            {np.episodeName}
          </CardTitle>
          <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
            <span className="tabular-nums">
              {fmtTime(start, tz)} &ndash; {fmtTime(end, tz)}
            </span>
            <span aria-hidden="true">&middot;</span>
            {c && <span>{c}</span>}
            {c && <span aria-hidden="true">&middot;</span>}
            <span>{np.duration} min</span>
          </CardDescription>
          <CardAction>
            <Badge variant="secondary" className="gap-1.5 font-medium">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-foreground/60"
              />
              Live
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div
            className={cn(
              "grid gap-6",
              poster && "lg:grid-cols-[minmax(0,1fr)_160px]",
            )}
          >
            <div className="min-w-0">
              {hasDesc && (
                <p className="max-w-[58ch] text-sm leading-relaxed text-muted-foreground">
                  {np.description}
                </p>
              )}

              <div className="mt-6 max-w-md">
                <Progress
                  value={pct}
                  aria-label="Episode progress"
                  className="h-2"
                />
                <div className="mt-2 flex justify-between text-xs tabular-nums text-muted-foreground">
                  <span>
                    {minsLeft > 0 ? `${minsLeft} min left` : "Wrapping up"}
                  </span>
                  <span>Ends {fmtTime(end, tz)}</span>
                </div>
              </div>

              {upNext && (
                <div className="mt-6 flex min-w-0 items-center gap-3 rounded-lg border border-border p-3">
                  {thumb ? (
                    <Thumb src={thumb} className="aspect-video w-24 rounded-md" />
                  ) : null}
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">
                      Up next &middot;{" "}
                      <span className="tabular-nums">
                        {fmtTime(upNext.startTime, tz)}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium leading-snug">
                      {upNext.episodeName}
                    </p>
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
                className="hidden aspect-[2/3] w-full rounded-lg border border-border object-cover lg:block"
              />
            )}
          </div>
        </CardContent>
        <CardFooter className="justify-between gap-4">
          <WatchLiveButton slug={slug} />
          <p className="hidden font-mono text-xs text-muted-foreground/60 sm:block">
            Streams on adultswim.com
          </p>
        </CardFooter>
      </Card>
    </section>
  );
});

export default OnAir;
