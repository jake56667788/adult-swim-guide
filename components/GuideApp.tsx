"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useRouter } from "next/navigation";
import { fetchCurrent, fetchSchedule, fetchShows, refreshShow } from "@/lib/api";
import type { CurrentResponse, ScheduleResponse, Show } from "@/lib/api";
import { loadArt, type ArtMap } from "@/lib/art";
import { channelColor, channelName, FALLBACK_SHOWS } from "@/lib/meta";
import { randomBump } from "@/lib/quotes";
import TopBar, { type RefreshState, type SignalStatus } from "./TopBar";
import ChannelRail from "./ChannelRail";
import OnAir from "./OnAir";
import Schedule from "./Schedule";
import EpgFeeds from "./EpgFeeds";
import Footer from "./Footer";

export default function GuideApp({ initialSlug }: { initialSlug?: string }) {
  const router = useRouter();

  const [shows, setShows] = useState<Show[]>([]);
  const [slug, setSlug] = useState(initialSlug ?? "");
  const [hours, setHours] = useState(6);
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<CurrentResponse | null>(null);
  const [scheduleData, setScheduleData] = useState<ScheduleResponse | null>(null);
  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [loadingSchedule, setLoadingSchedule] = useState(true);
  const [errorCurrent, setErrorCurrent] = useState(false);
  const [errorSchedule, setErrorSchedule] = useState(false);
  const [refreshState, setRefreshState] = useState<RefreshState>("idle");
  const [bump, setBump] = useState(() => randomBump());
  const [now, setNow] = useState<number | null>(null);
  const [art, setArt] = useState<ArtMap>({});

  // Mutable stores kept out of render; snapshots go to state.
  const artStore = useRef<ArtMap>({});
  const slugRef = useRef(initialSlug ?? "");
  const hoursRef = useRef(6);
  const showsRef = useRef<Show[]>([]);
  const rolling = useRef(false);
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

  const announce = useCallback((msg: string) => {
    const el = announceRef.current;
    if (!el) return;
    el.textContent = "";
    setTimeout(() => {
      el.textContent = msg;
    }, 60);
  }, []);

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
    setLoadingSchedule(true);
    try {
      const d = await fetchSchedule(s, h);
      if (slugRef.current !== s) return;
      setScheduleData(d);
      setErrorSchedule(false);
    } catch {
      if (slugRef.current !== s) return;
      setScheduleData(null);
      setErrorSchedule(true);
    } finally {
      if (slugRef.current === s) setLoadingSchedule(false);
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
      setBump(randomBump());
      loadArt(next, artStore.current).then(() =>
        setArt({ ...artStore.current }),
      );
      loadCurrent(next);
      loadSchedule(next, hoursRef.current);
    },
    [loadCurrent, loadSchedule],
  );

  const selectShow = useCallback(
    (next: string) => {
      if (!next || next === slugRef.current) return;
      startChannel(next);
      const i = showsRef.current.findIndex((s) => s.slug === next);
      const name = showsRef.current[i]?.name || channelName(next);
      announce(`Channel ${String(i + 1).padStart(2, "0")}, ${name}.`);
    },
    [announce, startChannel],
  );

  const selectShowRef = useRef(selectShow);
  useEffect(() => {
    selectShowRef.current = selectShow;
  }, [selectShow]);

  // Boot: load the channel list, resolve the initial channel, migrate #hash URLs.
  useEffect(() => {
    let alive = true;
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

      const hash = decodeURIComponent(location.hash.slice(1));
      const valid = (s?: string | null) => !!s && list.some((x) => x.slug === s);
      const target = valid(initialSlug)
        ? (initialSlug as string)
        : valid(hash)
          ? hash
          : list[0].slug;

      if (!initialSlug || initialSlug !== target) {
        router.replace(`/${target}`);
      }

      startChannel(target);
    })();
    const onHash = () => {
      const s = decodeURIComponent(location.hash.slice(1));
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

  // Route → channel sync (back/forward, rail navigation on /[slug])
  useEffect(() => {
    if (!initialSlug) return;
    if (
      initialSlug !== slugRef.current &&
      showsRef.current.some((s) => s.slug === initialSlug)
    ) {
      selectShowRef.current(initialSlug);
    }
  }, [initialSlug]);

  // Clock + progress tick
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Poll: refresh data every minute and when the tab becomes visible again
  useEffect(() => {
    const t = setInterval(() => {
      loadCurrent(slugRef.current);
      loadSchedule(slugRef.current, hoursRef.current);
    }, 60000);
    const onVis = () => {
      if (!document.hidden) {
        loadCurrent(slugRef.current);
        loadSchedule(slugRef.current, hoursRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loadCurrent, loadSchedule]);

  // Rollover: reload as soon as the current episode ends (or a break is over)
  useEffect(() => {
    if (now == null || rolling.current) return;
    const np = current?.now_playing;
    const sched = scheduleData?.schedule ?? [];
    let due = false;
    if (np) {
      due = now >= np.startTime + np.duration * 60000;
    } else {
      const up = sched.find((e) => e.startTime > now) ?? null;
      due = Boolean(up && now >= up.startTime);
    }
    if (due) {
      rolling.current = true;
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
    setRefreshState("busy");
    try {
      await refreshShow(slugRef.current);
      await Promise.all([
        loadCurrent(slugRef.current),
        loadSchedule(slugRef.current, hoursRef.current),
      ]);
      setRefreshState("done");
    } catch {
      setRefreshState("failed");
    }
    setTimeout(() => setRefreshState("idle"), 1500);
  }, [loadCurrent, loadSchedule]);

  // "/" focuses the episode search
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

  // Document title follows the on-now episode
  useEffect(() => {
    const name = shows.find((s) => s.slug === slug)?.name || channelName(slug);
    const np = current?.now_playing;
    document.title = np
      ? `${name}: ${np.episodeName}`
      : name
        ? `${name} on [as] guide`
        : "[as] guide";
  }, [shows, slug, current]);

  const status: SignalStatus =
    loadingCurrent && !current
      ? "loading"
      : current?.now_playing
        ? "live"
        : "break";
  const showName =
    shows.find((s) => s.slug === slug)?.name || channelName(slug);
  const chIndex = Math.max(
    0,
    shows.findIndex((s) => s.slug === slug),
  );

  return (
    <div
      className="min-h-dvh"
      style={{ "--accent": channelColor(slug) } as CSSProperties}
    >
      <a href="#schedule-head" className="skip">
        Skip to schedule
      </a>
      <TopBar status={status} refreshState={refreshState} onRefresh={onRefresh} />
      <ChannelRail variant="strip" shows={shows} slug={slug} onSelect={goTo} />
      <div className="mx-auto flex w-full max-w-[1440px]">
        <ChannelRail variant="rail" shows={shows} slug={slug} onSelect={goTo} />
        <main id="main" className="min-w-0 flex-1">
          <div
            id="panel"
            role="tabpanel"
            aria-label={showName || "Channel"}
            className="mx-auto max-w-[880px] px-5 md:px-8"
          >
            <OnAir
              slug={slug}
              showName={showName}
              chIndex={chIndex}
              current={current}
              schedule={scheduleData?.schedule ?? []}
              bump={bump}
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
              onQuery={setQuery}
              onHours={onHours}
              onRetry={() => loadSchedule(slugRef.current, hoursRef.current)}
            />
            <EpgFeeds slug={slug} />
            <Footer lastUpdated={current?.last_updated ?? null} />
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
