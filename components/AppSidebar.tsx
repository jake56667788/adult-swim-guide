"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CircleHelp, Github, Menu, Rss, RotateCw, Star, X } from "lucide-react";
import { toast } from "@/components/ui/toast";

import type { Show } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type RefreshState = "idle" | "busy" | "done" | "failed";

export type SidebarPage = "faq" | "feeds";

const PINNED_STORAGE_KEY = "as-guide-pinned-channels";

type Props = {
  shows: Show[];
  // Channel being viewed. Empty on the FAQ and feeds pages.
  slug: string;
  page?: SidebarPage;
  onSelect: (slug: string) => void;
  refreshState?: RefreshState;
  onRefresh?: () => void;
};

function CopyXmltv({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const url = `${location.origin}${slug ? `/epg/${slug}.xml` : "/epg.xml"}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.add({ title: "XMLTV URL copied", description: url, type: "success" });
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      toast.add({ title: "Couldn\u2019t copy \u2014 open /epg.xml and copy the address", type: "error" });
    }
  };
  return (
    <Button
      type="button"
      onClick={copy}
      className="w-full"
    >
      {copied ? <Check /> : null}
      {copied ? "Copied" : "Copy XMLTV"}
    </Button>
  );
}

function ChannelRow({
  show,
  active,
  pinned,
  tabIndex,
  onSelect,
  onTogglePin,
}: {
  show: Show;
  active: boolean;
  pinned: boolean;
  tabIndex: number;
  onSelect: (slug: string) => void;
  onTogglePin: (slug: string) => void;
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-0.5 rounded-md transition-colors",
        active
          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
      )}
    >
      <button
        id={`tab-${show.slug}`}
        type="button"
        data-channel-item="true"
        aria-current={active ? "page" : undefined}
        tabIndex={tabIndex}
        onClick={() => onSelect(show.slug)}
        className="min-w-0 flex-1 truncate rounded-md px-3 py-2 text-left text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {show.name}
      </button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={pinned ? `Unpin ${show.name}` : `Pin ${show.name}`}
        aria-pressed={pinned}
        onClick={() => onTogglePin(show.slug)}
        className={cn(
          "mr-1 size-7 shrink-0 rounded-md transition-opacity",
          pinned
            ? "text-foreground opacity-100 hover:bg-transparent hover:text-foreground"
            : "text-muted-foreground/60 hover:bg-transparent hover:text-foreground lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100",
        )}
      >
        <Star
          className={cn("size-3.5", pinned && "fill-current")}
          aria-hidden="true"
        />
      </Button>
    </div>
  );
}

function SidebarBody({
  shows,
  slug,
  page,
  pinned,
  onTogglePin,
  onSelect,
  onNavigate,
  refreshState = "idle",
  onRefresh,
}: Props & {
  pinned: string[];
  onTogglePin: (slug: string) => void;
  onNavigate?: () => void;
}) {
  const listRef = useRef<HTMLElement>(null);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const root = listRef.current;
    if (!root) return;
    const tabs = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[data-channel-item="true"]'),
    );
    const i = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let j: number | null = null;
    if (e.key === "ArrowDown") j = (i + 1) % tabs.length;
    else if (e.key === "ArrowUp") j = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = tabs.length - 1;
    if (j === null) return;
    e.preventDefault();
    tabs[i].tabIndex = -1;
    tabs[j].tabIndex = 0;
    tabs[j].focus();
  };

  const pinnedSet = new Set(pinned);
  const pinnedShows = shows.filter((s) => pinnedSet.has(s.slug));
  const otherShows = shows.filter((s) => !pinnedSet.has(s.slug));
  const orderedShows = [...pinnedShows, ...otherShows];
  const firstTabSlug = orderedShows[0]?.slug;

  const refreshLabel =
    refreshState === "busy"
      ? "Refreshing"
      : refreshState === "done"
        ? "Updated"
        : refreshState === "failed"
          ? "Failed"
          : "Refresh";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-1 px-5 pb-4 pt-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="w-fit rounded-md text-lg font-semibold tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Adult Swim EPG
        </Link>
      </div>

      <ScrollArea className="min-h-0 flex-1 [&_[data-radix-scroll-area-viewport]>div]:!block">
        <nav
          ref={listRef}
          aria-label="Channel"
          onKeyDown={onKeyDown}
          className="flex flex-col px-3 pb-3"
        >
          {pinnedShows.length > 0 && (
            <>
              <p className="px-3 pb-1 text-[11px] font-medium text-muted-foreground">
                Pinned
              </p>
              <div className="flex flex-col gap-0.5">
                {pinnedShows.map((s) => {
                  const on = s.slug === slug;
                  return (
                    <ChannelRow
                      key={s.slug}
                      show={s}
                      active={on}
                      pinned
                      tabIndex={on || (!slug && s.slug === firstTabSlug) ? 0 : -1}
                      onSelect={onSelect}
                      onTogglePin={onTogglePin}
                    />
                  );
                })}
              </div>
              <Separator className="my-2" />
              {otherShows.length > 0 && (
                <p className="px-3 pb-1 text-[11px] font-medium text-muted-foreground">
                  Channels
                </p>
              )}
            </>
          )}
          <div className="flex flex-col gap-0.5">
            {otherShows.map((s) => {
              const on = s.slug === slug;
              return (
                <ChannelRow
                  key={s.slug}
                  show={s}
                  active={on}
                  pinned={false}
                  tabIndex={on || (!slug && s.slug === firstTabSlug) ? 0 : -1}
                  onSelect={onSelect}
                  onTogglePin={onTogglePin}
                />
              );
            })}
          </div>
        </nav>
      </ScrollArea>

      <nav
        aria-label="Guide info"
        className="flex flex-col gap-0.5 border-t border-sidebar-border px-3 py-3"
      >
        {[
          { href: "/feeds", id: "feeds" as const, label: "XMLTV feeds", Icon: Rss },
          { href: "/faq", id: "faq" as const, label: "FAQ", Icon: CircleHelp },
        ].map(({ href, id, label, Icon }) => (
          <Link
            key={id}
            href={href}
            onClick={onNavigate}
            aria-current={page === id ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
              page === id
                ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {label}
          </Link>
        ))}
      </nav>

      <div className="flex flex-col gap-2 border-t border-sidebar-border p-4">
        <CopyXmltv slug={slug} />
        {onRefresh && (
        <Button
          type="button"
          variant="outline"
          onClick={onRefresh}
          disabled={refreshState === "busy"}
          aria-live="polite"
          className={cn(
            "w-full",
            refreshState === "failed" && "text-destructive",
          )}
        >
          {refreshState === "done" ? (
            <Check />
          ) : refreshState === "failed" ? (
            <X />
          ) : (
            <RotateCw className={cn(refreshState === "busy" && "animate-spin")} />
          )}
          {refreshLabel}
        </Button>
        )}
        <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
          <span>Jellyfin &middot; Plex &middot; TiviMate</span>
          <a
            href="https://github.com/jake56667788/adult-swim-guide"
            target="_blank"
            rel="noopener"
            aria-label="Source on GitHub"
            className="rounded-md p-1 outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Github className="size-4" />
          </a>
        </div>
        <p className="text-[11px] leading-snug text-muted-foreground/70">
          This product uses the{" "}
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener"
            className="underline decoration-border underline-offset-2 transition-colors hover:text-foreground"
          >
            TMDB
          </a>{" "}
          API but is not endorsed or certified by TMDB.
        </p>
      </div>
    </div>
  );
}

const AppSidebar = memo(function AppSidebar(props: Props) {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PINNED_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setPinned(parsed.filter((item): item is string => typeof item === "string"));
      }
    } catch {}
  }, []);

  const togglePin = useCallback((channelSlug: string) => {
    setPinned((prev) => {
      const next = prev.includes(channelSlug)
        ? prev.filter((item) => item !== channelSlug)
        : [...prev, channelSlug];
      try {
        localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const current =
    props.page === "faq"
      ? "FAQ"
      : props.page === "feeds"
        ? "XMLTV feeds"
        : props.shows.find((s) => s.slug === props.slug)?.name;

  return (
    <>
      {/* Desktop: fixed sidebar */}
      <aside
        aria-label="Channels"
        className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:block"
      >
        <SidebarBody {...props} pinned={pinned} onTogglePin={togglePin} />
      </aside>

      {/* Mobile: slim bar that opens the same sidebar as a drawer */}
      <div className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-border bg-background px-2 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Open channels">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            aria-describedby="drawer-desc"
            onInteractOutside={(e) => {
              if (
                (e.target as HTMLElement | null)?.closest('[data-slot="toast"]')
              ) {
                e.preventDefault();
              }
            }}
          >
            <SheetTitle className="sr-only">Channels</SheetTitle>
            <SheetDescription id="drawer-desc" className="sr-only">
              Pick a channel, copy the XMLTV guide, or refresh the schedule.
            </SheetDescription>
            <SidebarBody
              {...props}
              pinned={pinned}
              onTogglePin={togglePin}
              onNavigate={() => setOpen(false)}
              onSelect={(s) => {
                props.onSelect(s);
                setOpen(false);
              }}
            />
          </SheetContent>
        </Sheet>
        <span className="truncate text-sm font-medium">
          {current ?? "Adult Swim EPG"}
        </span>
      </div>
    </>
  );
});

export default AppSidebar;
