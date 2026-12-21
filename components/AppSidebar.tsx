"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, CircleHelp, Github, Menu, Rss, RotateCw, X } from "lucide-react";
import { toast } from "sonner";

import type { Show } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn, chNum } from "@/lib/utils";

export type RefreshState = "idle" | "busy" | "done" | "failed";

export type SidebarPage = "faq" | "feeds";

type Props = {
  shows: Show[];
  // Channel being viewed. Empty on the FAQ and feeds pages.
  slug: string;
  page?: SidebarPage;
  onSelect: (slug: string) => void;
  refreshState?: RefreshState;
  onRefresh?: () => void;
};

/* Device-local clock; seconds tick in mono. */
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
      className="font-mono text-xs tabular-nums text-muted-foreground"
      aria-hidden="true"
    >
      {now
        ? now.toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
            second: "2-digit",
            timeZoneName: "short",
          })
        : "--:--:--"}
    </time>
  );
}

function CopyXmltv({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const url = `${location.origin}${slug ? `/epg/${slug}.xml` : "/epg.xml"}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("XMLTV URL copied", { description: url });
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      toast.error("Couldn\u2019t copy \u2014 open /epg.xml and copy the address");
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

function SidebarBody({
  shows,
  slug,
  page,
  onSelect,
  refreshState = "idle",
  onRefresh,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const root = listRef.current;
    if (!root) return;
    const tabs = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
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
          className="w-fit rounded-md text-lg font-semibold tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Adult Swim EPG
        </Link>
        <Clock />
      </div>

      <div className="flex items-center justify-between px-5 pb-2 text-xs text-muted-foreground">
        <span>Channels</span>
        <span className="font-mono tabular-nums">{shows.length}</span>
      </div>

      <ScrollArea className="min-h-0 flex-1 [&_[data-radix-scroll-area-viewport]>div]:!block">
        <div
          ref={listRef}
          role="tablist"
          aria-label="Channel"
          aria-orientation="vertical"
          onKeyDown={onKeyDown}
          className="flex flex-col gap-0.5 px-3 pb-3"
        >
          {shows.map((s, i) => {
            const on = s.slug === slug;
            return (
              <button
                key={s.slug}
                id={`tab-${s.slug}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls="panel"
                tabIndex={on ? 0 : -1}
                onClick={() => onSelect(s.slug)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  on
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                )}
              >
                <span className="w-5 shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                  {chNum(i)}
                </span>
                <span className="min-w-0 truncate">{s.name}</span>
              </button>
            );
          })}
        </div>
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
      </div>
    </div>
  );
}

const AppSidebar = memo(function AppSidebar(props: Props) {
  const [open, setOpen] = useState(false);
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
        <SidebarBody {...props} />
      </aside>

      {/* Mobile: slim bar that opens the same sidebar as a drawer */}
      <div className="sticky top-0 z-40 flex h-12 items-center gap-2 border-b border-border bg-background px-2 lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label="Open channels">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" aria-describedby="drawer-desc">
            <SheetTitle className="sr-only">Channels</SheetTitle>
            <SheetDescription id="drawer-desc" className="sr-only">
              Pick a channel, copy the XMLTV guide, or refresh the schedule.
            </SheetDescription>
            <SidebarBody
              {...props}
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
