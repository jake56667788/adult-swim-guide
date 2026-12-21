import type { ReactNode } from "react";
import Link from "next/link";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { CHANNEL_NAMES, channelColor } from "@/lib/meta";
import { ROOT_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const linkCls =
  "text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-muted-foreground";
const olCls = "mt-3 list-decimal space-y-1.5 pl-5";

const CHANNEL_COUNT = Object.keys(CHANNEL_NAMES).length;

const FAQS: { q: string; a: ReactNode }[] = [
  {
    q: "What is this?",
    a: (
      <p>
        {SITE_NAME} shows what is on right now and what is next on each Adult
        Swim 24/7 stream channel. It also publishes the same schedule as a free
        XMLTV electronic program guide (EPG) for Plex, Jellyfin and other DVR
        or IPTV software.
      </p>
    ),
  },
  {
    q: "Does it stream video?",
    a: (
      <p>
        No. It provides schedule data only. The streams play on adultswim.com,
        and the Watch live button opens them there. This is an unofficial fan
        project and is not affiliated with Adult Swim.
      </p>
    ),
  },
  {
    q: "Where do I find the guide URL?",
    a: (
      <p>
        Open DVR / XMLTV feeds above and copy an address. Use the all-channels
        address to add every channel, or the single-channel address for the
        channel you are viewing. Every channel also has its own XMLTV link in
        the list at the bottom of this page.
      </p>
    ),
  },
  {
    q: "How do I add it to Jellyfin?",
    a: (
      <ol className={olCls}>
        <li>Open the Jellyfin Dashboard and go to Live TV.</li>
        <li>Under TV Guide Data Providers, add a provider and choose XMLTV.</li>
        <li>Paste an XMLTV URL from DVR / XMLTV feeds above and save.</li>
        <li>
          Refresh guide data. Menu names can differ slightly between versions.
        </li>
      </ol>
    ),
  },
  {
    q: "How do I add it to Plex?",
    a: (
      <>
        <ol className={olCls}>
          <li>
            In Plex Web, open your server settings and go to Live TV &amp; DVR.
          </li>
          <li>
            Click DVR Setup. If you already have a DVR, delete it first. The
            XMLTV option only appears during initial setup.
          </li>
          <li>
            Select your tuner, choose Antenna or Cable, and pick any country.
            The country does not matter for XMLTV.
          </li>
          <li>
            Under Guide Data Sources / XMLTV, paste the address and finish. Set
            the refresh interval to something short.
          </li>
        </ol>
        <p className="mt-2">
          Plex needs the all-channels feed for a sensible channel lineup.
        </p>
      </>
    ),
  },
  {
    q: "Do I need anything else?",
    a: (
      <p>
        Just the feed URL. No account, key or subscription is required, and the
        guide refreshes itself. Channels are numbered in the same order as the
        list below, so DVR channel numbers stay stable.
      </p>
    ),
  },
  {
    q: "How often does it update?",
    a: (
      <p>
        The page polls Adult Swim&rsquo;s public schedule endpoints every minute
        while open, and the XMLTV files are rebuilt on the same cycle, so DVR
        guide data stays current without any manual action.
      </p>
    ),
  },
  {
    q: "Which channels are included?",
    a: (
      <p>
        All {CHANNEL_COUNT} Adult Swim 24/7 streams, listed at the bottom of
        this page.
      </p>
    ),
  },
];

// Server-rendered FAQ and channel links. Rendered inside GuideApp's column,
// between the feeds row and the footer. The answers are in the HTML even when
// collapsed, so search engines can read them without running JS.
export default function About({ slug }: { slug?: string }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    url: SITE_URL,
    description: ROOT_DESCRIPTION,
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  const name = slug ? CHANNEL_NAMES[slug] : undefined;

  return (
    <section
      aria-labelledby="faq-head"
      className="pb-2 pt-8 text-[13px] leading-relaxed text-muted-foreground"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div
        aria-hidden="true"
        className="mb-3 h-0.5 w-10 rounded-full bg-[var(--channel)]"
      />
      <h2 id="faq-head" className="pb-1 text-lg font-semibold tracking-tight text-foreground">
        FAQ
        {name && <span className="sr-only"> about the {name} guide</span>}
      </h2>

      <Accordion type="single" collapsible className="text-[13px]">
        {FAQS.map(({ q, a }) => (
          <AccordionItem key={q} value={q} className="border-border/60">
            <AccordionTrigger className="py-3.5 text-[13px] font-medium">
              {q}
            </AccordionTrigger>
            <AccordionContent className="max-w-[68ch] pb-5 text-[13px] leading-relaxed text-muted-foreground">
              {a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <h3 className="mt-8 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
        All channels
      </h3>
      <nav aria-label="All channels" className="mt-3">
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {Object.entries(CHANNEL_NAMES).map(([s, n]) => (
            <li key={s} className="flex flex-wrap items-center gap-x-3">
              <span
                aria-hidden="true"
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: channelColor(s) }}
              />
              <Link href={`/${s}`} className={linkCls}>
                {n}
              </Link>
              <a
                href={`/epg/${s}.xml`}
                className="font-mono text-[10px] tracking-wider text-muted-foreground/60 uppercase transition-colors hover:text-foreground"
              >
                XMLTV
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
