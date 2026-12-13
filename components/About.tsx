import Link from "next/link";
import { CHANNEL_NAMES } from "@/lib/meta";
import { ROOT_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

const codeCls =
  "break-all rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[12px] text-ink";
const linkCls =
  "text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";
const h3Cls = "mt-8 text-[13px] font-medium text-ink";

// Server-rendered, crawlable text: what the site is, the XMLTV URLs, setup
// steps and links to every channel. Search engines read this without JS.
export default function About({ slug }: { slug?: string }) {
  const name = slug ? CHANNEL_NAMES[slug] : undefined;
  const allUrl = `${SITE_URL}/epg.xml`;
  const oneUrl = name && slug ? `${SITE_URL}/epg/${slug}.xml` : null;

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
      aria-labelledby="about-head"
      className="mx-auto max-w-[880px] border-t border-line px-4 py-10 text-[13px] leading-relaxed text-ink-2 md:px-8"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <h2 id="about-head" className="text-[15px] font-medium text-ink">
        {name
          ? `${name} on Adult Swim 24/7: live schedule and XMLTV guide`
          : "Adult Swim 24/7 streams: live guide and XMLTV EPG for Plex and Jellyfin"}
      </h2>
      <p className="mt-3 max-w-[68ch]">
        {SITE_NAME} shows what is on right now and what is next on each Adult
        Swim 24/7 stream channel. It also publishes the same schedule as a free
        XMLTV electronic program guide (EPG) that Plex, Jellyfin and other DVR
        or IPTV software can read. It is an unofficial fan project and is not
        affiliated with Adult Swim. It provides schedule data only; the
        streams play on adultswim.com.
      </p>

      <h3 className={h3Cls}>XMLTV guide URLs</h3>
      <ul className="mt-3 grid gap-3">
        <li>
          All channels: <code className={codeCls}>{allUrl}</code>
        </li>
        {oneUrl && (
          <li>
            {name} only: <code className={codeCls}>{oneUrl}</code>
          </li>
        )}
      </ul>

      <h3 className={h3Cls}>Add the guide to Jellyfin</h3>
      <ol className="mt-3 max-w-[68ch] list-decimal space-y-1.5 pl-5">
        <li>Open the Jellyfin Dashboard and go to Live TV.</li>
        <li>Under TV Guide Data Providers, add a provider and choose XMLTV.</li>
        <li>Paste one of the XMLTV URLs above and save.</li>
        <li>Refresh guide data. Menu names can differ slightly between versions.</li>
      </ol>

      <h3 className={h3Cls}>Add the guide to Plex</h3>
      <ol className="mt-3 max-w-[68ch] list-decimal space-y-1.5 pl-5">
        <li>In Plex Web, open your server settings and go to Live TV &amp; DVR.</li>
        <li>
          Click DVR Setup. If you already have a DVR, delete it first. The XMLTV
          option only appears during initial setup.
        </li>
        <li>
          Select your tuner, choose Antenna or Cable, and pick any country. The
          country does not matter for XMLTV.
        </li>
        <li>
          Click the link asking whether you have an XMLTV guide, choose a
          language, and paste one of the XMLTV URLs above.
        </li>
        <li>Name the guide, review the channel mapping and finish.</li>
      </ol>
      <p className="mt-3 max-w-[68ch]">
        The XMLTV guide replaces Plex&rsquo;s own guide data for that DVR, and
        you still need a tuner or IPTV source that provides the channels. Steps
        follow Plex&rsquo;s own article,{" "}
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

      <h3 className={h3Cls}>All channels</h3>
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
