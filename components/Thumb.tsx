"use client";

import { memo, useState } from "react";
import { cn } from "@/lib/utils";

// 16:9 episode artwork — only renders when src exists
export const Thumb = memo(function Thumb({
  src,
  className,
  eager = false,
  width,
  height,
}: {
  src: string;
  className?: string;
  eager?: boolean;
  width?: number;
  height?: number;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanSrc = src?.trim() ?? "";

  if (!cleanSrc || failedSrc === cleanSrc) return null;

  return (
    <span
      className={cn(
        "relative block shrink-0 overflow-hidden border border-border bg-muted/40",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cleanSrc}
        alt=""
        width={width}
        height={height}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onError={() => setFailedSrc(cleanSrc)}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </span>
  );
});
