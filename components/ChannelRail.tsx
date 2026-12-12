"use client";

import { memo, useEffect, useRef } from "react";
import type { Show } from "@/lib/api";
import { channelColor } from "@/lib/meta";
import { chNum, cn } from "@/lib/utils";

type Props = {
  shows: Show[];
  slug: string;
  onSelect: (slug: string) => void;
  variant: "rail" | "strip";
  className?: string;
};

// Channel list: a sticky left rail on desktop, a horizontal strip on phones.
const ChannelRail = memo(function ChannelRail({
  shows,
  slug,
  onSelect,
  variant,
  className,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the selected chip in view on the mobile strip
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

  // Roving-tabindex arrow-key navigation (ported from the original guide)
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
            "shrink-0 rounded-md px-3 py-2 text-[12.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink",
            on ? "bg-ink text-bg" : "text-ink-2 hover:text-ink",
          )}
        >
          <span
            className={cn(
              "mr-2 font-mono text-[10px] tabular-nums",
              on ? "opacity-60" : "text-ink-3",
            )}
          >
            {chNum(i)}
          </span>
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
          "group relative flex w-full items-center gap-3 px-4 py-[9px] text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ink",
          on ? "bg-surface-2 text-ink" : "hover:bg-surface-2/60",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-accent transition-opacity duration-150",
            on ? "opacity-100" : "opacity-0",
          )}
        />
        <span
          className={cn(
            "w-6 shrink-0 font-mono text-[11px] tabular-nums",
            on ? "text-ink-2" : "text-ink-3",
          )}
        >
          {chNum(i)}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
          {s.name}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 shrink-0 rounded-[2px] transition-opacity duration-150",
            on ? "opacity-100" : "opacity-0 group-hover:opacity-80",
          )}
          style={{ background: channelColor(s.slug) }}
        />
      </button>
    );
  });

  if (variant === "strip") {
    return (
      <nav
        aria-label="Channels"
        className={cn(
          "sticky top-14 z-20 border-b border-line bg-bg/85 backdrop-blur-md lg:hidden",
          className,
        )}
      >
        <div
          ref={listRef}
          role="tablist"
          aria-label="Channel"
          onKeyDown={onKeyDown}
          className="scrollbar-none flex gap-1 overflow-x-auto px-4 py-2"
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
        "sticky top-14 hidden h-[calc(100vh-3.5rem)] w-56 shrink-0 flex-col border-r border-line lg:flex",
        className,
      )}
    >
      <p className="px-4 pb-2 pt-6 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-3">
        Channels · {shows.length}
      </p>
      <div
        ref={listRef}
        role="tablist"
        aria-label="Channel"
        onKeyDown={onKeyDown}
        className="flex flex-1 flex-col overflow-y-auto pb-6"
      >
        {items}
      </div>
    </nav>
  );
});

export default ChannelRail;
