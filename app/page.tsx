import type { Metadata } from "next";
import GuideApp from "@/components/GuideApp";
import About from "@/components/About";
import { pageMeta, ROOT_DESCRIPTION, ROOT_TITLE } from "@/lib/site";

export const metadata: Metadata = pageMeta(ROOT_TITLE, ROOT_DESCRIPTION, "/");

export default function Home() {
  return (
    <>
      <GuideApp />
      <About />
    </>
  );
}
