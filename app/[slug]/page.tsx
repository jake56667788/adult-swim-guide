import type { Metadata } from "next";
import GuideApp from "@/components/GuideApp";
import { CHANNEL_NAMES } from "@/lib/meta";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const name = CHANNEL_NAMES[slug];
  return { title: name ?? "[as] guide" };
}

export default async function ChannelPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <GuideApp initialSlug={slug} />;
}
