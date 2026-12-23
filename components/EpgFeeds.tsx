"use client";

import { useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "@/components/ui/toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FALLBACK_SHOWS } from "@/lib/meta";
import { chNum } from "@/lib/utils";

function FeedRow({
  id,
  label,
  value,
}: {
  id: string;
  label: string;
  value: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!value) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el) {
        try {
          el.select();
          ok = document.execCommand("copy");
        } catch {
          ok = false;
        }
      }
    }
    if (ok) {
      toast.add({ title: "Feed URL copied", description: value, type: "success" });
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } else {
      toast.add({ title: "Couldn't copy — select the URL manually", type: "error" });
    }
  };
  return (
    <div>
      <label
        htmlFor={id}
        className="font-mono text-xs font-medium text-muted-foreground"
      >
        {label}
      </label>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
        <Input
          id={id}
          type="text"
          readOnly
          value={value}
          className="h-10 min-w-0 flex-1 bg-muted/50 font-mono text-xs text-muted-foreground shadow-none"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={copy}
          className={
            copied
              ? "h-10 w-full shrink-0 text-foreground sm:w-auto"
              : "h-10 w-full shrink-0 sm:w-auto"
          }
        >
          {copied ? (
            <Check className="!size-3.5" aria-hidden="true" />
          ) : (
            <Copy className="!size-3.5" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
    </div>
  );
}

export default function EpgFeeds() {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  return (
    <section aria-labelledby="feeds-head" className="pb-10 pt-9">
      <h1
        id="feeds-head"
        className="text-3xl font-semibold leading-none tracking-tight md:text-4xl"
      >
        XMLTV feeds
      </h1>
      <p className="mt-3 max-w-[56ch] text-[13px] leading-relaxed text-muted-foreground">
        Paste an XMLTV guide address into your DVR or Live&nbsp;TV settings. Use
        the all-channels feed for a full lineup, or a single channel&rsquo;s feed
        for just that stream.
      </p>
      <div className="mt-6 max-w-3xl">
        <FeedRow
          id="epg-all"
          label="All channels"
          value={origin ? `${origin}/epg.xml` : ""}
        />
      </div>
      <div className="mt-8 max-w-3xl border-t border-border pt-6">
        <h2 className="mb-4 text-xs font-medium text-muted-foreground">
          Single-channel feeds
        </h2>
        <ul className="grid gap-5">
          {FALLBACK_SHOWS.map((s, i) => (
            <li key={s.slug}>
              <FeedRow
                id={`epg-${s.slug}`}
                label={`${chNum(i)}  ${s.name}`}
                value={origin ? `${origin}/epg/${s.slug}.xml` : ""}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
