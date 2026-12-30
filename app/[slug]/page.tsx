import type { Metadata } from "next";
import { headers } from "next/headers";
import GuideApp from "@/components/GuideApp";
import type { CurrentResponse, ScheduleResponse } from "@/lib/api";
import { CHANNEL_NAMES } from "@/lib/meta";
import { pageMeta, ROOT_DESCRIPTION, ROOT_TITLE, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

const SAFE_HOST_RE = /^(?:\[[0-9a-fA-F:]+\]|[a-zA-Z0-9.-]+)(?::\d{1,5})?$/;

function firstHeaderValue(value: string | null): string {
  return value?.split(",")[0]?.trim() ?? "";
}

function getChannelName(slug: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(CHANNEL_NAMES, slug)
    ? CHANNEL_NAMES[slug]
    : undefined;
}

async function resolveOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host =
      firstHeaderValue(h.get("x-forwarded-host")) ||
      firstHeaderValue(h.get("host"));
    if (host && SAFE_HOST_RE.test(host)) {
      const hostname =
        host.includes(":") && !host.endsWith("]")
          ? host.slice(0, host.lastIndexOf(":")).toLowerCase()
          : host.toLowerCase();
      const isLocal =
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname === "[::1]";
      const rawProto = firstHeaderValue(h.get("x-forwarded-proto")).toLowerCase();
      const proto =
        rawProto === "http" || rawProto === "https"
          ? rawProto
          : isLocal
            ? "http"
            : "https";
      return new URL(`${proto}://${host}`).origin;
    }
  } catch {
    // Fallback to configured site URL if request headers are unavailable.
  }
  return SITE_URL;
}

async function fetchInitial<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const name = getChannelName(slug);
  if (!name) {
    return {
      ...pageMeta(ROOT_TITLE, ROOT_DESCRIPTION, "/"),
      robots: { index: false, follow: true },
    };
  }
  return pageMeta(
    `${name} schedule and XMLTV EPG: Adult Swim 24/7 stream`,
    `What is on the Adult Swim ${name} 24/7 stream now and next, with a free XMLTV guide (EPG) URL for Jellyfin, Plex-compatible tools and other live TV software.`,
    `/${slug}`,
  );
}

export default async function ChannelPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let initialCurrent: CurrentResponse | null = null;
  let initialSchedule: ScheduleResponse | null = null;

  if (getChannelName(slug)) {
    const origin = await resolveOrigin();
    const encoded = encodeURIComponent(slug);
    [initialCurrent, initialSchedule] = await Promise.all([
      fetchInitial<CurrentResponse>(`${origin}/api/current?show=${encoded}`),
      fetchInitial<ScheduleResponse>(`${origin}/api/schedule/6?show=${encoded}`),
    ]);
  }

  return (
    <GuideApp
      initialSlug={slug}
      initialCurrent={initialCurrent}
      initialSchedule={initialSchedule}
    />
  );
}
