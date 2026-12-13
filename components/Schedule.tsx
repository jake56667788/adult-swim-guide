"use client";

import { memo, useMemo } from "react";
import { Search } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Segmented } from "./ui/segmented";
import { Skeleton } from "./ui/skeleton";
import { Thumb } from "./Thumb";
import type { ArtMap } from "@/lib/art";
import { thumbFor } from "@/lib/art";
import type { Episode } from "@/lib/api";
import { BREAKS } from "@/lib/quotes";
import { cn, code, fmtDate, fmtDay, timeParts } from "@/lib/utils";

type Row =
  | { type: "day"; ms: number }
  | { type: "gap"; label: string }
  | { type: "ep"; ep: Episode; first: boolean };

function buildRows(list: Episode[], filtered: boolean): Row[] {
  const rows: Row[] = [];
  let prevDay = new Date().toDateString();
  let breakN = 0;
  list.forEach((ep, i) => {
    const dayKey = new Date(ep.startTime).toDateString();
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
    rows.push({ type: "ep", ep, first: i === 0 && !filtered });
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
  onQuery: (q: string) => void;
  onHours: (h: number) => void;
  onRetry: () => void;
};

const Schedule = memo(function Schedule({
  slug,
  episodes,
  hours,
  query,
  loading,
  error,
  art,
  onQuery,
  onHours,
  onRetry,
}: Props) {
  const q = query.trim().toLowerCase();
  const list = useMemo(
    () =>
      q
        ? episodes.filter((e) => (e.episodeName || "").toLowerCase().includes(q))
        : episodes,
    [episodes, q],
  );
  const rows = useMemo(() => buildRows(list, Boolean(q)), [list, q]);
  const withArt = useMemo(
    () => list.some((ep) => thumbFor(art, slug, ep)),
    [list, art, slug],
  );

  return (
    <section aria-labelledby="schedule-head" className="pb-4 pt-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2
            id="schedule-head"
            tabIndex={-1}
            className="text-[1.35rem] font-semibold tracking-tight focus-visible:outline-none"
          >
            Schedule
          </h2>
          <p className="mt-1 text-[12px] text-ink-3">
            {episodes.length} episodes · next {hours}h
          </p>
        </div>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <Segmented
            label="Time range"
            value={hours}
            onChange={onHours}
            options={[
              { value: 6, label: "6h" },
              { value: 12, label: "12h" },
              { value: 24, label: "24h" },
            ]}
          />
          <div className="relative sm:w-52">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
            <Input
              id="search"
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search episodes"
              autoComplete="off"
              spellCheck={false}
              className="h-9 rounded-lg pl-9 pr-8 text-[13px] [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
        </div>
      </div>

      {loading && !episodes.length ? (
        <div className="mt-5" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 border-b border-line py-3">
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
        <div className="mt-8 rounded-lg border border-line-strong p-6 text-center">
          <p className="text-[13px] text-ink-2">Couldn&rsquo;t load the schedule.</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : !list.length ? (
        <p className="mt-8 max-w-[40ch] text-[13px] leading-relaxed text-ink-2">
          {q ? (
            <>
              No episodes match &ldquo;{query.trim()}&rdquo; in the next {hours} hours.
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
        <ol className="mt-3">
          {rows.map((row, i) => {
            if (row.type === "day") {
              return (
                <li key={`d-${row.ms}-${i}`} className="pt-7 first:pt-1">
                  <h3 className="flex items-baseline justify-between gap-3 border-b border-line pb-2 text-[15px] font-medium">
                    <span>{fmtDay(row.ms)}</span>
                    <span className="text-[11px] text-ink-3">{fmtDate(row.ms)}</span>
                  </h3>
                </li>
              );
            }
            if (row.type === "gap") {
              return (
                <li
                  key={`g-${i}`}
                  className="flex items-center gap-3 py-1.5 text-[11px] text-ink-3"
                >
                  <span aria-hidden="true" className="w-10 shrink-0 border-t border-dashed border-line-strong" />
                  <span>{row.label}</span>
                  <span aria-hidden="true" className="flex-1 border-t border-dashed border-line-strong" />
                </li>
              );
            }
            const { ep, first } = row;
            const t = timeParts(ep.startTime);
            const c = code(ep.seasonNumber, ep.episodeNumber);
            return (
              <li
                key={`${ep.startTime}-${i}`}
                className="group flex items-center gap-3.5 border-b border-line py-2.5 transition-colors duration-100 hover:bg-surface/60"
              >
                <div className="w-11 shrink-0">
                  <div className="text-[13px] font-medium tabular-nums leading-none">
                    {t.hm}
                  </div>
                  <div className="mt-1 text-[10px] uppercase leading-none text-ink-3">
                    {t.ap}
                  </div>
                </div>
                {withArt && <Thumb src={thumbFor(art, slug, ep)} className="aspect-video w-20 rounded" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {first && (
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 animate-blink rounded-full bg-accent"
                      />
                    )}
                    <span className="truncate text-[13px] font-medium leading-snug">
                      {ep.episodeName}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums text-ink-3">
                    {c && <span>{c}</span>}
                    {c && <span aria-hidden="true">·</span>}
                    <span>{ep.duration} min</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
});

export default Schedule;
