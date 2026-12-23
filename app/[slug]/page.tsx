import type { Metadata } from "next";
import { headers } from "next/headers";
import GuideApp from "@/components/GuideApp";
import type { CurrentResponse, ScheduleResponse } from "@/lib/api";
import { CHANNEL_NAMES } from "@/lib/meta";
import { pageMeta, ROOT_DESCRIPTION, ROOT_TITLE, SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

async function resolveOrigin(): Promise<string> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) {
      const proto =
        h.get("x-forwarded-proto") ||
        (host.startsWith("localhost") || host.startsWith("127.0.0.1")
          ? "http"
          : "https");
      return `${proto}://${host}`;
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
  const name = CHANNEL_NAMES[slug];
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

  if (CHANNEL_NAMES[slug]) {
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
