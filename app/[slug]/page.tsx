import type { Metadata } from "next";
import GuideApp from "@/components/GuideApp";
import About from "@/components/About";
import { CHANNEL_NAMES } from "@/lib/meta";
import { pageMeta, ROOT_DESCRIPTION, ROOT_TITLE } from "@/lib/site";

export function generateStaticParams() {
  return Object.keys(CHANNEL_NAMES).map((slug) => ({ slug }));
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
  return (
    <>
      <GuideApp initialSlug={slug} />
      <About slug={slug} />
    </>
  );
}
