"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Github, Moon, RotateCw, Sun, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

/* Master-control clock: seconds tick in mono. */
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
      className="hidden font-mono text-xs tabular-nums text-muted-foreground md:block"
      aria-hidden="true"
    >
      {now
        ? now.toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            timeZone,
          })
        : "--:--:--"}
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
            className="h-8 max-w-[7.5rem] gap-1 bg-transparent px-2 text-[11px] shadow-none sm:max-w-[9.5rem] sm:gap-1.5 sm:px-2.5 sm:text-xs"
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

function CopyXmltv() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const url = `${location.origin}/epg.xml`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("XMLTV URL copied", { description: url });
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      toast.error("Couldn't copy \u2014 open /epg.xml and copy the address");
    }
  };
  return (
    <Button
      type="button"
      size="sm"
      onClick={copy}
      className="h-8 bg-brand px-3 text-xs text-white hover:bg-brand-hover"
    >
      {copied ? "Copied" : "Copy XMLTV"}
    </Button>
  );
}

type Theme = "dark" | "light" | "system";

function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("as-guide-theme");
      if (saved === "light" || saved === "system") setTheme(saved);
    } catch {}
  }, []);
  const change = (v: string) => {
    const next = v as Theme;
    setTheme(next);
    applyTheme(next);
    try {
      localStorage.setItem("as-guide-theme", next);
    } catch {}
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Theme"
          className="size-8"
        >
          <Sun className="size-4 dark:hidden" />
          <Moon className="hidden size-4 dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme} onValueChange={change}>
          <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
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
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="flex h-14 items-center justify-between gap-3 px-4 md:px-5">
        <Link
          href="/"
          className="shrink-0 rounded-md text-base font-semibold tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:text-lg"
        >
          Adult Swim EPG
        </Link>

        <div className="flex items-center gap-1.5 md:gap-2">
          <Clock />
          <Separator orientation="vertical" className="mx-1 hidden h-4 md:block" />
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
                  "hidden h-8 gap-1.5 px-2.5 text-xs sm:inline-flex",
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
                <span className="hidden sm:inline">{refreshLabel}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Re-fetch this channel&rsquo;s schedule</TooltipContent>
          </Tooltip>
          <CopyXmltv />
          <ThemeToggle />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" asChild className="hidden sm:inline-flex">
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
