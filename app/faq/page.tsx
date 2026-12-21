import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import About from "@/components/About";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "FAQ: Adult Swim 24/7 stream guide and XMLTV EPG",
  "How the Adult Swim 24/7 stream guide works, and how to add its free XMLTV guide to Jellyfin, Plex-compatible tools and other live TV software.",
  "/faq",
);

export default function FaqPage() {
  return (
    <PageShell page="faq">
      <About />
    </PageShell>
  );
}
