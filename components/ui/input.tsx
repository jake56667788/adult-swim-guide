import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "h-10 w-full rounded-md border border-line-strong bg-transparent px-3 text-[13px] text-ink placeholder:text-ink-3 transition-colors duration-150 hover:border-ink-2 focus-visible:border-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink/10",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
