import { memo } from "react";
import { fmtTime } from "@/lib/utils";

const Footer = memo(function Footer({
  lastUpdated,
}: {
  lastUpdated: string | null;
}) {
  return (
    <footer className="border-t border-border pb-10 pt-5 font-mono text-[11px] leading-relaxed text-muted-foreground/70">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="tabular-nums">
          {lastUpdated
            ? `Updated ${fmtTime(new Date(lastUpdated).getTime())}`
            : "\u00a0"}
        </span>
        <span>
          Schedules from{" "}
          <a
            href="https://www.adultswim.com/streams"
            target="_blank"
            rel="noopener"
            className="text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            adultswim.com
          </a>{" "}
          &middot; Artwork from{" "}
          <a
            href="https://www.tvmaze.com"
            target="_blank"
            rel="noopener"
            className="text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            TVMaze
          </a>
        </span>
      </div>
      <p className="mt-2">
        Unofficial fan project &mdash; not affiliated with Adult Swim.
      </p>
    </footer>
  );
});

export default Footer;
