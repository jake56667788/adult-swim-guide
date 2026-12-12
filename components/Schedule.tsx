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
    <section aria-labelledby="schedule-head" className="pb-4 pt-10">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h2
            id="schedule-head"
            tabIndex={-1}
            className="text-[1.75rem] font-semibold leading-none tracking-tight focus-visible:outline-none"
          >
            Schedule
          </h2>
          <p className="mt-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-3">
            {episodes.length} episodes · next {hours}h
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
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
          <div className="relative sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
            <Input
              id="search"
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder="Search episodes"
              autoComplete="off"
              spellCheck={false}
              className="pl-9 pr-8 [&::-webkit-search-cancel-button]:hidden"
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line-strong px-1.5 py-0.5 font-mono text-[10px] text-ink-3 sm:block">
              /
            </kbd>
          </div>
        </div>
      </div>

      {loading && !episodes.length ? (
        <div className="mt-6" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 border-b border-line py-3.5">
              <Skeleton className="h-8 w-12" />
              <Skeleton className="h-[54px] w-24" />
              <div className="flex-1">
                <Skeleton className="h-4 w-2/5" />
                <Skeleton className="mt-2 h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : error && !episodes.length ? (
        <div className="mt-10 rounded-md border border-line-strong p-8 text-center">
          <p className="text-[14px] text-ink-2">Couldn&rsquo;t load the schedule.</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : !list.length ? (
        <p className="mt-10 max-w-[44ch] text-[14px] leading-relaxed text-ink-2">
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
        <ol className="mt-4">
          {rows.map((row, i) => {
            if (row.type === "day") {
              return (
                <li key={`d-${row.ms}-${i}`} className="pt-9 first:pt-2">
                  <h3 className="flex items-baseline justify-between gap-3 border-b border-ink pb-2 text-[1.3rem] font-semibold tracking-tight">
                    <span>{fmtDay(row.ms)}</span>
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-3">
                      {fmtDate(row.ms)}
                    </span>
                  </h3>
                </li>
              );
            }
            if (row.type === "gap") {
              return (
                <li
                  key={`g-${i}`}
                  className="flex items-center gap-3 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-3"
                >
                  <span
                    aria-hidden="true"
                    className="w-12 shrink-0 border-t border-dashed border-line-strong"
                  />
                  <span>{row.label}</span>
                  <span
                    aria-hidden="true"
                    className="flex-1 border-t border-dashed border-line-strong"
                  />
                </li>
              );
            }
            const { ep, first } = row;
            const t = timeParts(ep.startTime);
            const c = code(ep.seasonNumber, ep.episodeNumber);
            return (
              <li
                key={`${ep.startTime}-${i}`}
                className="group -mx-3 flex items-center gap-4 border-b border-line px-3 py-3 transition-colors duration-150 hover:bg-surface"
              >
                <div className="w-12 shrink-0">
                  <div className="font-mono text-[15px] font-medium leading-none tabular-nums">
                    {t.hm}
                  </div>
                  <div className="mt-1.5 font-mono text-[10px] uppercase leading-none tracking-[0.08em] text-ink-3">
                    {t.ap}
                  </div>
                </div>
                {withArt && <Thumb src={thumbFor(art, slug, ep)} className="aspect-video w-24" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {first && (
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 animate-blink rounded-[2px] bg-accent"
                      />
                    )}
                    <span className="truncate text-[14px] font-medium leading-snug">
                      {ep.episodeName}
                    </span>
                    {first && (
                      <span className="ml-auto hidden shrink-0 rounded border border-line-strong px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-ink-2 sm:block">
                        Next
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 font-mono text-[11px] tabular-nums text-ink-3">
                    {c && <span>{c}</span>}
                    {c && (
                      <span aria-hidden="true" className="text-ink-3">
                        ·
                      </span>
                    )}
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
