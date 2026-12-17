"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";
import { DEVICE_TZ, TIMEZONES, useTimeZone } from "@/lib/tz";

export type SignalStatus = "loading" | "live" | "break";
export type RefreshState = "idle" | "busy" | "done" | "failed";

function Clock() {
  const { timeZone } = useTimeZone();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <time
      dateTime={now?.toISOString()}
      className="hidden text-[12px] tabular-nums text-ink-2 sm:block"
      aria-hidden="true"
    >
      {now
        ? now.toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
            timeZone,
          })
        : "--:--"}
    </time>
  );
}

function ZonePicker() {
  const { choice, setChoice } = useTimeZone();
  return (
    <>
      <label htmlFor="tz" className="sr-only">
        Time zone
      </label>
      <select
        id="tz"
        value={choice}
        onChange={(e) => setChoice(e.target.value)}
        className="h-7 max-w-[9.5rem] rounded border border-line bg-bg px-1.5 text-[11px] text-ink-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/40"
      >
        {TIMEZONES.map((z) => (
          <option key={z.value} value={z.value}>
            {z.label}
          </option>
        ))}
        <option value={DEVICE_TZ}>Device time</option>
      </select>
    </>
  );
}

const TopBar = memo(function TopBar({
  refreshState,
  onRefresh,
}: {
  status?: SignalStatus;
  refreshState: RefreshState;
  onRefresh: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-5">
        <Link
          href="/"
          className="rounded text-[14px] font-semibold tracking-tight text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/40"
        >
          as<span className="font-normal text-ink-3"> guide</span>
        </Link>
        <div className="flex items-center gap-3 md:gap-4">
          <Clock />
          <ZonePicker />
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={refreshState === "busy"}
            className="h-7 gap-1.5 px-2 text-[11px]"
          >
            <RotateCw
              className={cn("size-3.5", refreshState === "busy" && "animate-spin")}
            />
            {refreshState === "busy"
              ? "Refreshing"
              : refreshState === "done"
                ? "Updated"
                : refreshState === "failed"
                  ? "Failed"
                  : "Refresh"}
          </Button>
        </div>
      </div>
    </header>
  );
});

export default TopBar;
