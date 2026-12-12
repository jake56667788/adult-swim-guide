import { memo } from "react";
import { cn } from "@/lib/utils";

// 16:9 episode artwork: grayscale until you hover, hatched placeholder otherwise.
export const Thumb = memo(function Thumb({
  src,
  className,
}: {
  src: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative block shrink-0 overflow-hidden rounded-md border border-line bg-surface",
        className,
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover grayscale contrast-[1.05] transition-[filter] duration-300 group-hover:grayscale-0"
        />
      ) : (
        <span className="absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgba(255,255,255,0.035)_6px_7px)]" />
      )}
    </span>
  );
});
