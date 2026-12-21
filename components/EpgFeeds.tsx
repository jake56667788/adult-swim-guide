"use client";

import { memo, useEffect, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
    try {
      await navigator.clipboard.writeText(value);
      toast.success("Feed URL copied", { description: value });
    } catch {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el) {
        el.select();
        document.execCommand("copy");
        toast.success("Feed URL copied", { description: value });
      } else {
        toast.error("Couldn't copy — select the URL manually");
      }
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  return (
    <div>
      <label
        htmlFor={id}
        className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted-foreground/70 uppercase"
      >
        {label}
      </label>
      <div className="mt-1.5 flex gap-2">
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
          className={copied ? "h-10 text-foreground" : "h-10"}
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

const EpgFeeds = memo(function EpgFeeds({ slug }: { slug: string }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  return (
    <Accordion type="single" collapsible className="border-b border-border">
      <AccordionItem value="feeds" className="border-b-0">
        <AccordionTrigger className="py-4 font-mono text-[11px] font-medium uppercase tracking-[0.16em]">
          DVR / XMLTV feeds
        </AccordionTrigger>
        <AccordionContent className="grid gap-5 pb-7">
          <p className="max-w-[56ch] text-[13px] leading-relaxed text-muted-foreground">
            Paste one of these XMLTV guide addresses into your DVR or Live&nbsp;TV
            settings.
          </p>
          <FeedRow
            id="epg-all"
            label="All channels"
            value={origin ? `${origin}/epg.xml` : ""}
          />
          <FeedRow
            id="epg-one"
            label="This channel only"
            value={origin ? `${origin}/epg/${slug}.xml` : ""}
          />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
});

export default EpgFeeds;
