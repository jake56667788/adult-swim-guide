"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/toast";
import { fetchCurrent, fetchSchedule, fetchShows, refreshShow } from "@/lib/api";
import type { CurrentResponse, Episode, ScheduleResponse, Show } from "@/lib/api";
import { loadArt, loadTmdbFallbacks, type ArtMap } from "@/lib/art";
import { CHANNEL_META, channelName, FALLBACK_SHOWS } from "@/lib/meta";
import AppSidebar, { type RefreshState } from "./AppSidebar";
import OnAir from "./OnAir";
import Schedule from "./Schedule";

function safeDecodeHash(): string {
  try {
    return decodeURIComponent(location.hash.slice(1));
  } catch {
    return "";
  }
}

export default function GuideApp({
  initialSlug,
  initialCurrent,
  initialSchedule,
  children,
}: {
  initialSlug?: string;
  initialCurrent?: CurrentResponse | null;
  initialSchedule?: ScheduleResponse | null;
  children?: ReactNode;
}) {
  const router = useRouter();

  const [shows, setShows] = useState<Show[]>([]);
  const [slug, setSlug] = useState(initialSlug ?? "");
  const [hours, setHours] = useState(6);
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<CurrentResponse | null>(initialCurrent ?? null);
  const [scheduleData, setScheduleData] = useState<ScheduleResponse | null>(
    initialSchedule ?? null,
  );
  const [loadingCurrent, setLoadingCurrent] = useState(!initialCurrent);
  const [loadingSchedule, setLoadingSchedule] = useState(!initialSchedule);
  const [errorCurrent, setErrorCurrent] = useState(false);
  const [errorSchedule, setErrorSchedule] = useState(false);
  const [refreshState, setRefreshState] = useState<RefreshState>("idle");
  const [now, setNow] = useState<number | null>(null);
  const [art, setArt] = useState<ArtMap>({});

  const artStore = useRef<ArtMap>({});
  const tvMazeSettled = useRef<Record<string, boolean>>({});
  const currentRef = useRef<CurrentResponse | null>(initialCurrent ?? null);
  const scheduleRef = useRef<ScheduleResponse | null>(initialSchedule ?? null);
  const slugRef = useRef(initialSlug ?? "");
  const hoursRef = useRef(6);
  const showsRef = useRef<Show[]>([]);
  const rolling = useRef(false);
  const lastRoll = useRef(0);
  const announceRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    slugRef.current = slug;
  }, [slug]);
  useEffect(() => {
    hoursRef.current = hours;
  }, [hours]);
  useEffect(() => {
    showsRef.current = shows;
  }, [shows]);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);
  useEffect(() => {
    scheduleRef.current = scheduleData;
  }, [scheduleData]);

  const announce = useCallback((msg: string) => {
    const el = announceRef.current;
    if (!el) return;
    el.textContent = "";
    setTimeout(() => {
      el.textContent = msg;
    }, 60);
  }, []);

  const runTmdbFallback = useCallback((s: string) => {
    if (!s || !tvMazeSettled.current[s]) return;
    const title =
      showsRef.current.find((x) => x.slug === s)?.name || channelName(s);
    if (!title) return;

    const eps: Episode[] = [];
    const cur = currentRef.current;
    if (cur?.now_playing && cur.now_playing.slug === s) eps.push(cur.now_playing);
    if (cur?.up_next && cur.up_next.slug === s) eps.push(cur.up_next);
    const sched = scheduleRef.current?.schedule ?? [];
    for (const ep of sched) {
      if (!ep.slug || ep.slug === s) eps.push(ep);
    }
    if (!eps.length) return;

    loadTmdbFallbacks(s, title, eps, artStore.current).then((added) => {
      if (added) {
        setArt({ ...artStore.current });
      }
    });
  }, []);

  const ensureArt = useCallback(
    (s: string) => {
      if (!s) return;
      if (artStore.current[s]) {
        tvMazeSettled.current[s] = true;
        runTmdbFallback(s);
        return;
      }
      if (!CHANNEL_META[s]?.tv) {
        tvMazeSettled.current[s] = true;
        runTmdbFallback(s);
        return;
      }
      loadArt(s, artStore.current).then(() => {
        tvMazeSettled.current[s] = true;
        if (artStore.current[s]) {
          setArt({ ...artStore.current });
        }
        runTmdbFallback(s);
      });
    },
    [runTmdbFallback],
  );

  const loadCurrent = useCallback(async (s: string) => {
    setLoadingCurrent(true);
    try {
      const d = await fetchCurrent(s);
      if (slugRef.current !== s) return;
      setCurrent(d);
      setErrorCurrent(false);
    } catch {
      if (slugRef.current !== s) return;
      setCurrent(null);
      setErrorCurrent(true);
    } finally {
      if (slugRef.current === s) setLoadingCurrent(false);
    }
  }, []);

  const loadSchedule = useCallback(async (s: string, h: number) => {
    // Drop responses for a channel or time range that is no longer selected.
    const stale = () => slugRef.current !== s || hoursRef.current !== h;
    setLoadingSchedule(true);
    try {
      const d = await fetchSchedule(s, h);
      if (stale()) return;
      setScheduleData(d);
      setErrorSchedule(false);
    } catch {
      if (stale()) return;
      setScheduleData(null);
      setErrorSchedule(true);
    } finally {
      if (!stale()) setLoadingSchedule(false);
    }
  }, []);

  const startChannel = useCallback(
    (next: string) => {
      slugRef.current = next;
      setSlug(next);
      setCurrent(null);
      setScheduleData(null);
      setLoadingCurrent(true);
      setLoadingSchedule(true);
      setErrorCurrent(false);
      setErrorSchedule(false);
      setQuery("");
      ensureArt(next);
      loadCurrent(next);
      loadSchedule(next, hoursRef.current);
    },
    [ensureArt, loadCurrent, loadSchedule],
  );

  const selectShow = useCallback(
    (next: string) => {
      if (!next || next === slugRef.current) return;
      startChannel(next);
      const name =
        showsRef.current.find((s) => s.slug === next)?.name || channelName(next);
      announce(name);
    },
    [announce, startChannel],
  );

  const selectShowRef = useRef(selectShow);
  useEffect(() => {
    selectShowRef.current = selectShow;
  }, [selectShow]);

  useEffect(() => {
    let alive = true;
    // Kick off artwork immediately for the initial route instead of blocking
    // behind /api/shows (which waits for all 13 channels on cold starts).
    if (initialSlug) {
      ensureArt(initialSlug);
    }
    (async () => {
      let list: Show[] = [];
      try {
        list = await fetchShows();
      } catch {
        list = [];
      }
      if (!alive) return;
      if (!list.length) list = FALLBACK_SHOWS as Show[];
      showsRef.current = list;
      setShows(list);

      const hash = safeDecodeHash();
      const valid = (s?: string | null) => !!s && list.some((x) => x.slug === s);
      const target = valid(initialSlug)
        ? (initialSlug as string)
        : valid(hash)
          ? hash
          : list[0].slug;

      if (!initialSlug || initialSlug !== target) {
        router.replace(`/${target}`);
      }

      if (
        initialSlug &&
        target === initialSlug &&
        (initialCurrent || initialSchedule)
      ) {
        slugRef.current = target;
        setSlug(target);
        ensureArt(target);
        if (!initialCurrent) loadCurrent(target);
        if (!initialSchedule) loadSchedule(target, hoursRef.current);
      } else {
        startChannel(target);
      }
    })();
    const onHash = () => {
      const s = safeDecodeHash();
      if (s && showsRef.current.some((x) => x.slug === s)) {
        router.replace(`/${s}`);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      alive = false;
      window.removeEventListener("hashchange", onHash);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Run TMDB fallback whenever episodes update after TVMaze has settled.
  useEffect(() => {
    if (!slug || !tvMazeSettled.current[slug]) return;
    runTmdbFallback(slug);
  }, [slug, current, scheduleData, shows, runTmdbFallback]);

  useEffect(() => {
    if (!initialSlug) return;
    if (
      initialSlug !== slugRef.current &&
      showsRef.current.some((s) => s.slug === initialSlug)
    ) {
      selectShowRef.current(initialSlug);
    }
  }, [initialSlug]);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      if (!slugRef.current) return;
      ensureArt(slugRef.current);
      loadCurrent(slugRef.current);
      loadSchedule(slugRef.current, hoursRef.current);
    }, 60000);
    const onVis = () => {
      if (!document.hidden && slugRef.current) {
        ensureArt(slugRef.current);
        loadCurrent(slugRef.current);
        loadSchedule(slugRef.current, hoursRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ensureArt, loadCurrent, loadSchedule]);

  useEffect(() => {
    if (now == null || rolling.current) return;
    // At most one rollover refetch every 10s, in case the device clock runs
    // ahead of the server's.
    if (now - lastRoll.current < 10000) return;
    const np = current?.now_playing;
    const sched = scheduleData?.schedule ?? [];
    const due = np
      ? now >= np.startTime + np.duration * 60000
      : sched.some(
          (e) => now >= e.startTime && now < e.startTime + e.duration * 60000,
        );
    if (due) {
      rolling.current = true;
      lastRoll.current = now;
      Promise.all([
        loadCurrent(slugRef.current),
        loadSchedule(slugRef.current, hoursRef.current),
      ]).finally(() => {
        rolling.current = false;
      });
    }
  }, [now, current, scheduleData, loadCurrent, loadSchedule]);

  const goTo = useCallback(
    (s: string) => {
      if (s === slugRef.current) return;
      router.push(`/${s}`);
    },
    [router],
  );

  const onHours = useCallback(
    (h: number) => {
      setHours(h);
      hoursRef.current = h;
      loadSchedule(slugRef.current, h);
    },
    [loadSchedule],
  );

  const onRefresh = useCallback(async () => {
    const s = slugRef.current;
    if (!s) return;
    setRefreshState("busy");
    try {
      ensureArt(s);
      const ok = await refreshShow(s);
      await Promise.all([
        loadCurrent(s),
        loadSchedule(s, hoursRef.current),
      ]);
      if (slugRef.current !== s) return;
      if (ok) {
        setRefreshState("done");
        toast.add({ title: "Schedule refreshed", type: "success" });
      } else {
        setRefreshState("failed");
        toast.add({ title: "Couldn't refresh — try again", type: "error" });
      }
    } catch {
      if (slugRef.current !== s) return;
      setRefreshState("failed");
      toast.add({ title: "Couldn't refresh — try again", type: "error" });
    }
    setTimeout(() => setRefreshState("idle"), 1500);
  }, [ensureArt, loadCurrent, loadSchedule]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
      )
        return;
      const el = document.getElementById("search") as HTMLInputElement | null;
      if (el) {
        e.preventDefault();
        el.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showName =
    shows.find((s) => s.slug === slug)?.name || channelName(slug);

  return (
    <div className="min-h-dvh bg-background lg:flex">
      <a href="#schedule-head" className="skip">
        Skip to schedule
      </a>
      <AppSidebar
        shows={shows}
        slug={slug}
        onSelect={goTo}
        refreshState={refreshState}
        onRefresh={onRefresh}
      />
      <div className="min-w-0 flex-1">
        <main id="main" className="min-w-0">
          <div
            id="panel"
            aria-label={showName || "Channel"}
            className="mx-auto max-w-[920px] px-4 md:px-10"
          >
            <OnAir
              slug={slug}
              current={current}
              schedule={scheduleData?.schedule ?? []}
              art={art}
              loading={loadingCurrent}
              error={errorCurrent}
              onRetry={() => loadCurrent(slugRef.current)}
              now={now}
            />
            <Schedule
              slug={slug}
              episodes={scheduleData?.schedule ?? []}
              hours={hours}
              query={query}
              loading={loadingSchedule}
              error={errorSchedule}
              art={art}
              now={now}
              onQuery={setQuery}
              onHours={onHours}
              onRetry={() => loadSchedule(slugRef.current, hoursRef.current)}
            />
            {children}
          </div>
        </main>
      </div>
      <p
        ref={announceRef}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />
    </div>
  );
}
