import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import EpgFeeds from "@/components/EpgFeeds";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "XMLTV feeds: Adult Swim 24/7 stream EPG URLs",
  "Free XMLTV guide (EPG) URLs for every Adult Swim 24/7 stream channel, for Jellyfin, Plex-compatible tools and other live TV software.",
  "/feeds",
);

export default function FeedsPage() {
  return (
    <PageShell page="feeds">
      <EpgFeeds />
    </PageShell>
  );
}
