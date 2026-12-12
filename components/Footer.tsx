import { memo } from "react";
import { fmtTime } from "@/lib/utils";

const Footer = memo(function Footer({ lastUpdated }: { lastUpdated: string | null }) {
  return (
    <footer className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 py-10 font-mono text-[11px] text-ink-3">
      <span>{lastUpdated ? `Updated ${fmtTime(new Date(lastUpdated).getTime())}` : "\u00a0"}</span>
      <span>
        Schedules from{" "}
        <a
          href="https://www.adultswim.com/streams"
          target="_blank"
          rel="noopener"
          className="text-ink-2 underline-offset-4 transition-colors hover:text-ink hover:underline"
        >
          adultswim.com
        </a>{" "}
        · Artwork from{" "}
        <a
          href="https://www.tvmaze.com"
          target="_blank"
          rel="noopener"
          className="text-ink-2 underline-offset-4 transition-colors hover:text-ink hover:underline"
        >
          TVMaze
        </a>
      </span>
    </footer>
  );
});

export default Footer;
