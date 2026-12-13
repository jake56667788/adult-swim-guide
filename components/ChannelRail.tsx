"use client";

import { memo, useEffect, useRef } from "react";
import type { Show } from "@/lib/api";
import { cn } from "@/lib/utils";

type Props = {
  shows: Show[];
  slug: string;
  onSelect: (slug: string) => void;
  variant: "rail" | "strip";
  className?: string;
};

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

  const items = shows.map((s) => {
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
            "shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors duration-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/40",
            on ? "bg-surface-2 text-ink" : "text-ink-2 hover:text-ink",
          )}
        >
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
          "w-full rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors duration-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ink/40",
          on
            ? "bg-surface-2 text-ink"
            : "text-ink-2 hover:bg-surface hover:text-ink",
        )}
      >
        {s.name}
      </button>
    );
  });

  if (variant === "strip") {
    return (
      <nav
        aria-label="Channels"
        className={cn(
          "sticky top-12 z-20 border-b border-line bg-bg lg:hidden",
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
        "sticky top-12 hidden h-[calc(100vh-3rem)] w-56 shrink-0 flex-col border-r border-line bg-bg lg:flex",
        className,
      )}
    >
      <div className="px-4 pb-3 pt-5">
        <p className="text-[11px] font-medium uppercase tracking-wider text-ink-3">
          Active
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
      <div className="border-t border-line px-4 py-3">
        <p className="text-[11px] text-ink-3">{shows.length} channels</p>
      </div>
    </nav>
  );
});

export default ChannelRail;
