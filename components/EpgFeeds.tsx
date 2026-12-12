"use client";

import { memo, useEffect, useState } from "react";
import { Check, Copy, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

function FeedRow({ id, label, value }: { id: string; label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el) {
        el.select();
        document.execCommand("copy");
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  return (
    <div>
      <label
        htmlFor={id}
        className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-3"
      >
        {label}
      </label>
      <div className="mt-1.5 flex">
        <input
          id={id}
          type="text"
          readOnly
          value={value}
          className="h-10 min-w-0 flex-1 rounded-l-md border border-line-strong bg-surface px-3 font-mono text-[12px] text-ink-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ink"
        />
        <button
          type="button"
          onClick={copy}
          className={cn(
            "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-r-md border border-l-0 border-line-strong px-3.5 text-[12px] font-medium transition-colors duration-150 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink",
            copied && "text-accent",
          )}
        >
          {copied ? (
            <Check className="size-3.5" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5 text-ink-3" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

const EpgFeeds = memo(function EpgFeeds({ slug }: { slug: string }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  return (
    <details className="group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
        <span className="text-[13px] font-medium">DVR / XMLTV feeds</span>
        <Plus
          className="size-4 text-ink-3 transition-transform duration-200 group-open:rotate-45"
          aria-hidden="true"
        />
      </summary>
      <div className="grid gap-5 pb-7 pt-1">
        <p className="max-w-[56ch] text-[13px] leading-relaxed text-ink-2">
          Paste one of these XMLTV guide addresses into your DVR or Live&nbsp;TV
          settings.
        </p>
        <FeedRow id="epg-all" label="All channels" value={origin ? `${origin}/epg.xml` : ""} />
        <FeedRow
          id="epg-one"
          label="This channel only"
          value={origin ? `${origin}/epg/${slug}.xml` : ""}
        />
      </div>
    </details>
  );
});

export default EpgFeeds;
