"use client";

import { memo, useMemo, useState } from "react";
import { ArrowUpRight, RefreshCw, Search } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Thumb } from "./Thumb";
import type { ArtMap } from "@/lib/art";
import { thumbFor, thumbFullFor } from "@/lib/art";
import { CHANNEL_META } from "@/lib/meta";
import type { Episode } from "@/lib/api";
import { BREAKS } from "@/lib/quotes";
import { useTimeZone } from "@/lib/tz";
import { cn, code, dayStamp, fmtDate, fmtDay, fmtTime, timeParts } from "@/lib/utils";

type Row =
  | { type: "day"; ms: number }
  | { type: "gap"; label: string }
  | { type: "ep"; ep: Episode };

function buildRows(
  list: Episode[],
  filtered: boolean,
  tz: string | undefined,
  todayKey: string,
): Row[] {
  const rows: Row[] = [];
  let prevDay = todayKey;
  let breakN = 0;
  list.forEach((ep, i) => {
    const dayKey = dayStamp(ep.startTime, tz);
    if (dayKey !== prevDay) {
      rows.push({ type: "day", ms: ep.startTime });
      prevDay = dayKey;
    }
    if (!filtered && i > 0) {
      const prev = list[i - 1];
      const gap = (ep.startTime - (prev.startTime + prev.duration * 60000)) / 60000;
      if (gap > 2) {
        rows.push({
          type: "gap",
          label: `${Math.round(gap)} min ${BREAKS[breakN++ % BREAKS.length].toLowerCase()}`,
        });
      }
    }
    rows.push({ type: "ep", ep });
  });
  return rows;
}

type Props = {
  slug: string;
  episodes: Episode[];
  hours: number;
  query: string;
  loading: boolean;
  error: boolean;
  art: ArtMap;
  now: number | null;
  onQuery: (q: string) => void;
  onHours: (h: number) => void;
  onRetry: () => void;
};

const headCls =
  "h-9 font-mono text-[10px] font-medium text-muted-foreground";

const Schedule = memo(function Schedule({
  slug,
  episodes,
  hours,
  query,
  loading,
  error,
  art,
  now,
  onQuery,
  onHours,
  onRetry,
}: Props) {
  const { timeZone } = useTimeZone();
  const [selected, setSelected] = useState<Episode | null>(null);
  const [brokenThumb, setBrokenThumb] = useState<string | null>(null);
  const todayKey = dayStamp(now ?? Date.now(), timeZone);
  const q = query.trim().toLowerCase();
  const list = useMemo(
    () =>
      q
        ? episodes.filter((e) => (e.episodeName || "").toLowerCase().includes(q))
        : episodes,
    [episodes, q],
  );
  const rows = useMemo(
    () => buildRows(list, Boolean(q), timeZone, todayKey),
    [list, q, timeZone, todayKey],
  );

  const isOnAir = (ep: Episode) => {
    if (now == null) return false;
    return now >= ep.startTime && now < ep.startTime + ep.duration * 60000;
  };

  const open = (ep: Episode) => setSelected(ep);
  const onRowKey = (e: React.KeyboardEvent, ep: Episode) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      open(ep);
    }
  };

  const selThumb = selected ? thumbFullFor(art, slug, selected) : "";
  const selCode = selected ? code(selected.seasonNumber, selected.episodeNumber) : "";
  const selDayKey = selected ? dayStamp(selected.startTime, timeZone) : "";
  const selHasDesc =
    selected?.description && selected.description !== "No description available.";

  return (
    <section
      aria-labelledby="schedule-head"
      className="border-b border-border pb-10 pt-9"
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h2
            id="schedule-head"
            tabIndex={-1}
            className="font-semibold tracking-tight text-3xl leading-none focus-visible:outline-none md:text-4xl"
          >
            Schedule
          </h2>
          <p className="mt-2.5 font-mono text-[11px] tabular-nums text-muted-foreground">
            {q
              ? `${list.length} of ${episodes.length} episodes`
              : `${episodes.length} episodes`}{" "}
            &middot; next {hours}h
          </p>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div
            role="group"
            aria-label="Time range"
            className="inline-flex h-10 w-fit items-center gap-0.5 rounded-lg bg-muted p-[3px] sm:h-9"
          >
            {[
              { value: 6, label: "6h" },
              { value: 12, label: "12h" },
              { value: 24, label: "24h" },
            ].map((o) => {
              const active = hours === o.value;
              return (
                <Button
                  key={o.value}
                  type="button"
                  variant={active ? "secondary" : "ghost"}
                  size="sm"
                  aria-pressed={active}
                  onClick={() => onHours(o.value)}
                  className={cn(
                    "h-full rounded-[calc(var(--radius)-2px)] px-4 font-mono text-[11px] sm:px-3",
                    active
                      ? "bg-card text-foreground shadow-sm hover:bg-card"
                      : "text-muted-foreground hover:bg-transparent hover:text-foreground",
                  )}
                >
                  {o.label}
                </Button>
              );
            })}
          </div>
          <div className="relative sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="search"
              type="search"
              aria-label="Search episodes"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search episodes"
              autoComplete="off"
              spellCheck={false}
              className="h-10 rounded-lg border-border bg-muted pl-9 pr-3 text-base sm:h-9 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
        </div>
      </div>

      {loading && !episodes.length ? (
        <div className="mt-6 min-h-[420px]" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-4 border-b border-border py-3"
            >
              <Skeleton className="h-7 w-10" />
              <Skeleton className="h-12 w-20" />
              <div className="flex-1">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="mt-2 h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : error && !episodes.length ? (
        <Alert variant="destructive" className="mt-6">
          <RefreshCw />
          <AlertTitle>Couldn&rsquo;t load the schedule</AlertTitle>
          <AlertDescription>
            <p>
              The guide data didn&rsquo;t come back. It usually fixes itself in a
              minute.
            </p>
            <Button variant="outline" size="sm" className="mt-1" onClick={onRetry}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : !list.length ? (
        <p className="mt-8 max-w-[40ch] text-sm leading-relaxed text-muted-foreground">
          {q ? (
            <>
              No episodes match &ldquo;{query.trim()}&rdquo; in the next {hours}{" "}
              hours.
              {hours < 24 ? " Try 24h." : ""}
            </>
          ) : (
            <>
              No episodes in the next {hours} hours.
              {hours < 24 ? " Try a longer range." : ""}
            </>
          )}
        </p>
      ) : (
        <Table className="mt-4 sm:table-fixed">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className={cn(headCls, "hidden w-16 sm:table-cell")}>
                Time
              </TableHead>
              <TableHead className={headCls}>Episode</TableHead>
              <TableHead className={cn(headCls, "hidden w-24 text-right sm:table-cell")}>
                Length
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, i) => {
              if (row.type === "day") {
                return (
                  <TableRow key={`d-${row.ms}-${i}`} className="hover:bg-transparent">
                    <TableCell colSpan={3} className="pb-3 pt-6 whitespace-normal">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <span className="font-semibold tracking-tight text-2xl leading-none">
                          {fmtDay(row.ms, timeZone)}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground/70">
                          {fmtDate(row.ms, timeZone)}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              }
              if (row.type === "gap") {
                return (
                  <TableRow key={`g-${i}`} className="hover:bg-transparent">
                    <TableCell colSpan={3} className="py-1.5 whitespace-normal">
                      <span className="block text-center font-mono text-[10px] text-muted-foreground">
                        &mdash;&nbsp;&nbsp;{row.label}&nbsp;&nbsp;&mdash;
                      </span>
                    </TableCell>
                  </TableRow>
                );
              }
              const { ep } = row;
              const t = timeParts(ep.startTime, timeZone);
              const c = code(ep.seasonNumber, ep.episodeNumber);
              const img = thumbFor(art, slug, ep);
              const on = isOnAir(ep);
              return (
                <TableRow
                  key={`${ep.startTime}-${i}`}
                  onClick={() => open(ep)}
                  onKeyDown={(e) => onRowKey(e, ep)}
                  role="button"
                  tabIndex={0}
                  aria-haspopup="dialog"
                  aria-label={`${ep.episodeName} details`}
                  className="cursor-pointer hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground/30"
                >
                  <TableCell className="hidden py-3 align-top sm:table-cell">
                    <div className="font-mono text-[14px] font-medium tabular-nums leading-none">
                      {t.hm}
                    </div>
                    <div className="mt-1.5 font-mono text-[9px] leading-none text-muted-foreground">
                      {t.ap}
                    </div>
                  </TableCell>
                  <TableCell className="py-3 whitespace-normal">
                    <div className="flex min-w-0 items-start gap-3.5">
                      {img ? (
                        <Thumb
                          src={img}
                          className="aspect-video w-24 shrink-0 sm:w-20"
                        />
                      ) : CHANNEL_META[slug]?.tv ? (
                        <span
                          aria-hidden="true"
                          className="aspect-video w-24 shrink-0 rounded-md bg-muted/30 sm:w-20"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[11px] tabular-nums text-muted-foreground sm:hidden">
                          {t.hm} {t.ap} &middot; {ep.duration} min
                          {c ? ` \u00b7 ${c}` : ""}
                        </p>
                        <p className="mt-1 text-sm font-medium leading-snug text-balance sm:mt-0">
                          {ep.episodeName}
                        </p>
                        {on && (
                          <span className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] font-medium text-foreground">
                            <span
                              aria-hidden="true"
                              className="live-dot size-1.5 rounded-full bg-foreground"
                            />
                            On now
                          </span>
                        )}
                        <p className="mt-1 hidden font-mono text-[10px] tabular-nums text-muted-foreground/80 sm:block">
                          {c}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden py-3 text-right align-top font-mono text-xs tabular-nums text-muted-foreground sm:table-cell">
                    {ep.duration} min
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {/* Episode detail dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[85dvh] gap-0 overflow-y-auto border-border bg-background p-0 sm:max-w-md">
          <DialogHeader className="sr-only">
            <DialogTitle>{selected?.episodeName}</DialogTitle>
            <DialogDescription>Episode details</DialogDescription>
          </DialogHeader>
          {selected && (
            <>
              {selThumb && brokenThumb !== selThumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selThumb}
                  alt=""
                  onError={() => setBrokenThumb(selThumb)}
                  className="aspect-video w-full border-b border-border object-cover"
                />
              ) : (
                <div className="flex h-40 items-center justify-center border-b border-border bg-muted">
                  <span className="font-mono text-xs text-muted-foreground/60">
                    {selected.seriesName || "Adult Swim"}
                  </span>
                </div>
              )}
              <div className="px-6 pt-5 pb-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] text-muted-foreground"
                  >
                    {selCode || "TV episode"}
                  </Badge>
                  <Badge
                    variant="outline"
                    className="font-mono text-[10px] tabular-nums text-muted-foreground"
                  >
                    {selected.duration} min
                  </Badge>
                  {isOnAir(selected) && (
                    <Badge className="gap-1.5 bg-foreground font-mono text-[10px] font-medium text-background">
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-background"
                      />
                      On now
                    </Badge>
                  )}
                </div>
                <h3 className="mt-4 font-semibold tracking-tight text-2xl leading-tight text-balance">
                  {selected.episodeName}
                </h3>
                <p className="mt-2 font-mono text-xs tabular-nums text-muted-foreground">
                  {selDayKey && selDayKey !== todayKey
                    ? `${fmtDay(selected.startTime, timeZone)} · `
                    : ""}
                  {fmtTime(selected.startTime, timeZone)} &ndash;{" "}
                  {fmtTime(
                    selected.startTime + selected.duration * 60000,
                    timeZone,
                  )}
                </p>
                {selHasDesc && (
                  <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                    {selected.description}
                  </p>
                )}
                <DialogFooter className="mt-6">
                  <Button variant="outline" size="sm" asChild>
                    <a
                      href={`https://www.adultswim.com/streams/${encodeURIComponent(slug)}`}
                      target="_blank"
                      rel="noopener"
                    >
                      Watch live
                      <ArrowUpRight className="!size-3.5" />
                    </a>
                  </Button>
                </DialogFooter>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
});

export default Schedule;
