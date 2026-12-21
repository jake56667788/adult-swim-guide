"use client";

import { memo, useEffect, useRef } from "react";
import type { Show } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { channelColor } from "@/lib/meta";
import { cn, chNum } from "@/lib/utils";

type Props = {
  shows: Show[];
  slug: string;
  onSelect: (slug: string) => void;
  variant: "rail" | "strip";
  className?: string;
};

const Dot = ({ color }: { color: string }) => (
  <span
    aria-hidden="true"
    className="size-1.5 shrink-0 rounded-full"
    style={{ backgroundColor: color }}
  />
);

const ChannelRail = memo(function ChannelRail({
  shows,
  slug,
  onSelect,
  variant,
  className,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (variant !== "strip") return;
    const root = listRef.current;
    if (!root) return;
    const el = root.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    if (!el) return;
    root.scrollTo({
      left: el.offsetLeft - (root.clientWidth - el.offsetWidth) / 2,
      behavior: "smooth",
    });
  }, [slug, shows, variant]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const root = listRef.current;
    if (!root) return;
    const tabs = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
    );
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let j: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") j = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
      j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = tabs.length - 1;
    if (j === null) return;
    e.preventDefault();
    tabs[i].tabIndex = -1;
    tabs[j].tabIndex = 0;
    tabs[j].focus();
    tabs[j].scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  const items = shows.map((s, i) => {
    const on = s.slug === slug;
    const id = `${variant}-tab-${s.slug}`;
    const num = chNum(i);
    const color = channelColor(s.slug);

    if (variant === "strip") {
      return (
        <button
          key={s.slug}
          id={id}
          type="button"
          role="tab"
          aria-selected={on}
          aria-controls="panel"
          tabIndex={on ? 0 : -1}
          onClick={() => onSelect(s.slug)}
          className={cn(
            "flex shrink-0 items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            on
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Dot color={color} />
          {s.name}
        </button>
      );
    }

    return (
      <button
        key={s.slug}
        id={id}
        type="button"
        role="tab"
        aria-selected={on}
        aria-controls="panel"
        tabIndex={on ? 0 : -1}
        onClick={() => onSelect(s.slug)}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          on
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
        )}
      >
        <span className="w-5 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground/50">
          {num}
        </span>
        <Dot color={color} />
        <span className="min-w-0 truncate">{s.name}</span>
      </button>
    );
  });

  if (variant === "strip") {
    return (
      <nav
        aria-label="Channels"
        className={cn(
          "sticky top-14 z-30 border-b border-border bg-background/85 backdrop-blur-md lg:hidden",
          className,
        )}
      >
        <div
          ref={listRef}
          role="tablist"
          aria-label="Channel"
          onKeyDown={onKeyDown}
          className="scrollbar-none flex gap-1 overflow-x-auto px-3 py-2"
        >
          {items}
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Channels"
      className={cn(
        "sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-60 shrink-0 flex-col border-r border-border bg-sidebar lg:flex",
        className,
      )}
    >
      <div className="flex h-12 items-center px-4">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Channels
        </p>
        <Badge
          variant="outline"
          className="ml-auto h-5 rounded-full px-1.5 font-mono text-[10px] tabular-nums text-muted-foreground"
        >
          {shows.length}
        </Badge>
      </div>
      <ScrollArea className="flex-1">
        <div
          ref={listRef}
          role="tablist"
          aria-label="Channel"
          onKeyDown={onKeyDown}
          className="flex flex-col gap-0.5 px-2 pb-4"
        >
          {items}
        </div>
      </ScrollArea>
      <div className="border-t border-border px-4 py-3">
        <p className="text-xs text-muted-foreground/80">
          {shows.length} Adult Swim 24/7 streams
        </p>
        <a
          href="/epg.xml"
          className="mt-1 block text-xs text-muted-foreground/60 underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          XMLTV guide for DVRs
        </a>
      </div>
    </nav>
  );
});

export default ChannelRail;
