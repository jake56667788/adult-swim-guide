"use client";

import { memo, useEffect, useRef } from "react";
import type { Show } from "@/lib/api";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, chNum } from "@/lib/utils";

type Props = {
  shows: Show[];
  slug: string;
  onSelect: (slug: string) => void;
  variant: "rail" | "strip";
  className?: string;
};

/* Master-control channel list: mono channel numbers, hairline rows,
   active channel inverted to a solid white block. */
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
            "flex shrink-0 items-center gap-2 px-3 py-1.5 uppercase outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            on
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground transition-colors hover:text-foreground",
          )}
        >
          <span
            className={cn(
              "font-mono text-[10px] tabular-nums",
              on ? "opacity-60" : "text-muted-foreground/50",
            )}
          >
            {num}
          </span>
          <span className="font-display text-[13px] leading-none">{s.name}</span>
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
          "flex w-full items-center gap-3 border-b border-border/60 px-4 py-2.5 text-left outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
          on
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
        )}
      >
        <span
          className={cn(
            "w-6 shrink-0 font-mono text-[11px] tabular-nums",
            on ? "opacity-60" : "text-muted-foreground/45",
          )}
        >
          {num}
        </span>
        <span className="min-w-0 truncate font-display text-[14px] leading-snug">
          {s.name}
        </span>
      </button>
    );
  });

  if (variant === "strip") {
    return (
      <nav
        aria-label="Channels"
        className={cn(
          "sticky top-14 z-30 border-b border-border bg-background lg:hidden",
          className,
        )}
      >
        <div
          ref={listRef}
          role="tablist"
          aria-label="Channel"
          onKeyDown={onKeyDown}
          className="scrollbar-none flex gap-2 overflow-x-auto px-3 py-2"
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
      <div className="flex h-11 items-center border-b border-border px-4">
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Channels
        </p>
        <p className="ml-auto font-mono text-[10px] tabular-nums text-muted-foreground/60">
          {shows.length}
        </p>
      </div>
      <ScrollArea className="flex-1">
        <div
          ref={listRef}
          role="tablist"
          aria-label="Channel"
          onKeyDown={onKeyDown}
          className="flex flex-col pb-4"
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
          className="mt-1 block font-mono text-[11px] uppercase tracking-wider text-muted-foreground/60 underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          XMLTV guide for DVRs
        </a>
      </div>
    </nav>
  );
});

export default ChannelRail;
