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

// Channel list: sticky left rail on desktop (dashboard style), horizontal strip on phones.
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

  // Roving-tabindex arrow-key navigation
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
            "shrink-0 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors duration-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink",
            on ? "bg-surface-2 text-ink" : "text-ink-2 hover:text-ink hover:bg-surface",
          )}
        >
          <span
            className={cn(
              "mr-2 font-mono text-[10px] tabular-nums",
              on ? "opacity-50" : "text-ink-3",
            )}
          >
            {chNum(i)}
          </span>
          {s.name}
        </button>
      );
    }

    // Desktop rail — full-width rounded pill when selected (MailNode / Milo style)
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
          "group relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors duration-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ink",
          on
            ? "bg-surface-2 text-ink"
            : "text-ink-2 hover:bg-surface hover:text-ink",
        )}
      >
        <span
          className={cn(
            "w-5 shrink-0 font-mono text-[11px] tabular-nums",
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
            "size-1.5 shrink-0 rounded-full transition-opacity duration-100",
            on ? "opacity-100" : "opacity-0 group-hover:opacity-70",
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
          "sticky top-12 z-20 border-b border-line bg-bg/90 backdrop-blur-md lg:hidden",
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
        "sticky top-12 hidden h-[calc(100vh-3rem)] w-60 shrink-0 flex-col border-r border-line bg-bg lg:flex",
        className,
      )}
    >
      <div className="px-3 pb-2 pt-5">
        <p className="px-3 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-ink-3">
          Channels
        </p>
        <p className="mt-0.5 px-3 font-mono text-[10px] text-ink-3">
          {shows.length} active
        </p>
      </div>
      <div
        ref={listRef}
        role="tablist"
        aria-label="Channel"
        onKeyDown={onKeyDown}
        className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-6"
      >
        {items}
      </div>
    </nav>
  );
});

export default ChannelRail;
