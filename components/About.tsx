import type { ReactNode } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { CHANNEL_NAMES } from "@/lib/meta";
import { ROOT_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const linkCls =
  "text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";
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
            Click the link asking whether you have an XMLTV guide, choose a
            language, and paste an XMLTV URL from DVR / XMLTV feeds above.
          </li>
          <li>Name the guide, review the channel mapping and finish.</li>
        </ol>
        <p className="mt-3">
          These steps follow Plex&rsquo;s own article,{" "}
          <a
            href="https://support.plex.tv/articles/using-an-xmltv-guide/"
            target="_blank"
            rel="noopener"
            className={linkCls}
          >
            Using an XMLTV guide
          </a>
          .
        </p>
      </>
    ),
  },
  {
    q: "Do I need anything else?",
    a: (
      <p>
        Yes. The guide only supplies listings. Plex needs a tuner or IPTV source
        that provides the channels, and Jellyfin Live TV needs a tuner or M3U
        source. In Plex, the XMLTV guide replaces Plex&rsquo;s own guide data
        for that DVR.
      </p>
    ),
  },
  {
    q: "How often does it update?",
    a: (
      <p>
        The schedule is refreshed from adultswim.com about every 30 minutes.
        This page checks for changes every minute while it is open.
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

// Server-rendered FAQ and channel links. The answers are in the HTML even
// when collapsed, so search engines can read them without running JS.
export default function About({ slug }: { slug?: string }) {
  const name = slug ? CHANNEL_NAMES[slug] : undefined;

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

  return (
    <section
      aria-labelledby="faq-head"
      className="mx-auto max-w-[880px] px-4 pb-12 pt-10 text-[13px] leading-relaxed text-ink-2 md:px-8"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <h2 id="faq-head" className="pb-3 text-[15px] font-medium text-ink">
        {name
          ? `${name} on Adult Swim 24/7: guide and XMLTV FAQ`
          : "FAQ: Adult Swim 24/7 guide and XMLTV EPG for Plex and Jellyfin"}
      </h2>

      <div className="border-t border-line">
        {FAQS.map(({ q, a }) => (
          <details key={q} className="group border-b border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-[13px] font-medium text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink [&::-webkit-details-marker]:hidden">
              <span>{q}</span>
              <Plus
                className="size-4 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-45"
                aria-hidden="true"
              />
            </summary>
            <div className="max-w-[68ch] pb-6">{a}</div>
          </details>
        ))}
      </div>

      <h3 className="mt-10 text-[13px] font-medium text-ink">All channels</h3>
      <nav aria-label="All channels" className="mt-3">
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {Object.entries(CHANNEL_NAMES).map(([s, n]) => (
            <li key={s} className="flex flex-wrap items-baseline gap-x-3">
              <Link href={`/${s}`} className={linkCls}>
                {n}
              </Link>
              <a href={`/epg/${s}.xml`} className="text-ink-3 hover:text-ink">
                XMLTV
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
