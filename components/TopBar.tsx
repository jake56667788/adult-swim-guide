"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Github, RotateCw, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { DEVICE_TZ, TIMEZONES, useTimeZone } from "@/lib/tz";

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
      className="hidden font-mono text-xs tracking-wide tabular-nums text-muted-foreground sm:block"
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
    <Select value={choice} onValueChange={setChoice}>
      <Tooltip>
        <TooltipTrigger asChild>
          <SelectTrigger
            size="sm"
            aria-label="Time zone"
            className="h-8 max-w-[9.5rem] gap-1.5 bg-muted/50 px-2.5 text-xs shadow-none"
          >
            <SelectValue />
          </SelectTrigger>
        </TooltipTrigger>
        <TooltipContent>Guide time zone</TooltipContent>
      </Tooltip>
      <SelectContent align="end">
        {TIMEZONES.map((z) => (
          <SelectItem key={z.value} value={z.value} className="text-xs">
            {z.label}
          </SelectItem>
        ))}
        <SelectItem value={DEVICE_TZ} className="text-xs">
          Device time
        </SelectItem>
      </SelectContent>
    </Select>
  );
}

const TopBar = memo(function TopBar({
  refreshState,
  onRefresh,
}: {
  refreshState: RefreshState;
  onRefresh: () => void;
}) {
  const refreshLabel =
    refreshState === "busy"
      ? "Refreshing"
      : refreshState === "done"
        ? "Updated"
        : refreshState === "failed"
          ? "Failed"
          : "Refresh";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="flex h-14 items-center justify-between gap-3 px-4 md:px-5">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="grid h-6 place-items-center rounded-[5px] border border-border bg-card px-1.5 font-mono text-[11px] font-bold tracking-tighter">
            [as]
          </span>
          <span className="text-[15px] font-semibold tracking-tight">guide</span>
        </Link>

        <div className="flex items-center gap-2 md:gap-2.5">
          <Clock />
          <Separator orientation="vertical" className="mx-0.5 hidden h-4 sm:block" />
          <ZonePicker />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onRefresh}
                disabled={refreshState === "busy"}
                aria-live="polite"
                className={cn(
                  "h-8 gap-1.5 px-2.5 text-xs",
                  refreshState === "failed" && "text-destructive",
                )}
              >
                {refreshState === "busy" || refreshState === "idle" ? (
                  <RotateCw
                    className={cn(
                      "size-3.5",
                      refreshState === "busy" && "animate-spin",
                    )}
                  />
                ) : refreshState === "done" ? (
                  <Check className="size-3.5" />
                ) : (
                  <X className="size-3.5" />
                )}
                {refreshLabel}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Re-fetch this channel&rsquo;s schedule</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" asChild>
                <a
                  href="https://github.com/jake56667788/adult-swim-guide"
                  target="_blank"
                  rel="noopener"
                  aria-label="Source on GitHub"
                >
                  <Github className="size-4" />
                </a>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Source on GitHub</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </header>
  );
});

export default TopBar;
