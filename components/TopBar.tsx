"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { RotateCw } from "lucide-react";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

export type SignalStatus = "loading" | "live" | "break";
export type RefreshState = "idle" | "busy" | "done" | "failed";

function Clock() {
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
        ? now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
        : "--:--"}
    </time>
  );
}

const LABEL = { loading: "Syncing", live: "On air", break: "Break" } as const;

const TopBar = memo(function TopBar({
  status,
  refreshState,
  onRefresh,
}: {
  status: SignalStatus;
  refreshState: RefreshState;
  onRefresh: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-5">
        <Link
          href="/"
          className="inline-flex items-baseline gap-2 rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/40"
        >
          <span className="text-[15px] font-semibold tracking-tight">[as]</span>
          <span className="text-[11px] uppercase tracking-widest text-ink-3">
            guide
          </span>
        </Link>
        <div className="flex items-center gap-3 md:gap-4">
          <span
            className="hidden items-center gap-2 text-[11px] text-ink-2 sm:inline-flex"
            role="status"
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                status === "loading" && "animate-pulse bg-ink-3",
                status === "live" && "animate-blink bg-accent",
                status === "break" && "border border-ink-3",
              )}
            />
            {LABEL[status]}
          </span>
          <Clock />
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
