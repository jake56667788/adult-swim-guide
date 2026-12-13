import type { Metadata } from "next";

// Canonical site URL. Set NEXT_PUBLIC_SITE_URL if you move to a custom domain.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://adult-swim-epg-v2.vercel.app")
).replace(/\/$/, "");

export const SITE_NAME = "[as] guide";

export const ROOT_TITLE =
  "Adult Swim 24/7 Stream Guide and XMLTV EPG for Plex and Jellyfin";

export const ROOT_DESCRIPTION =
  "Live schedule for every Adult Swim 24/7 stream channel, plus a free XMLTV guide (EPG) URL you can add to Jellyfin, Plex-compatible tools and other live TV software.";

// Per-page metadata with a stable title, canonical URL and social tags.
export function pageMeta(
  title: string,
  description: string,
  path: string,
): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: path,
    },
    twitter: { card: "summary", title, description },
  };
}
