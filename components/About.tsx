import type { ReactNode } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { CHANNEL_NAMES } from "@/lib/meta";
import { ROOT_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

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
        Open XMLTV feeds in the sidebar and copy an address. Use the
        all-channels address to add every channel, or a single-channel address
        for one channel. The Copy XMLTV button in the sidebar copies the
        address for the channel you are viewing.
      </p>
    ),
  },
  {
    q: "How do I add it to Jellyfin?",
    a: (
      <ol className={olCls}>
        <li>Open the Jellyfin Dashboard and go to Live TV.</li>
        <li>Under TV Guide Data Providers, add a provider and choose XMLTV.</li>
        <li>Paste an XMLTV URL from the XMLTV feeds page and save.</li>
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
        sidebar, so DVR channel numbers stay stable.
      </p>
    ),
  },
  {
    q: "How often does it update?",
    a: (
      <p>
        Schedule data is re-fetched from Adult Swim about every 30 minutes. The
        page polls this guide&rsquo;s API every minute while open, and XMLTV
        feeds are cached for up to 15 minutes, so DVR guide data stays current
        without any manual action.
      </p>
    ),
  },
  {
    q: "Which channels are included?",
    a: (
      <p>
        All {CHANNEL_COUNT} Adult Swim 24/7 streams, listed in the sidebar and on
        the XMLTV feeds page.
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
      className="pb-10 pt-9 text-[13px] leading-relaxed text-muted-foreground"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <h2
        id="faq-head"
        className="font-semibold tracking-tight text-3xl leading-none text-foreground focus-visible:outline-none md:text-4xl"
      >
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

    </section>
  );
}
