import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const https = (u?: string | null) =>
  u ? String(u).replace(/^http:/, "https:") : "";

export const fmtTime = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export const fmtDay = (ms: number) =>
  new Date(ms).toLocaleDateString([], { weekday: "long" });

export const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString([], { month: "short", day: "numeric" });

export const code = (s?: number | null, e?: number | null) =>
  s && e ? `S${s} E${e}` : "";

export const minsWord = (m: number) => `${m} minute${m === 1 ? "" : "s"}`;

export const chNum = (i: number) => String(i + 1).padStart(2, "0");

// Split a clock time into the digits and the AM/PM part, so the digits can be set large.
export const timeParts = (ms: number) => {
  const t = fmtTime(ms);
  const m = t.match(/^(.*?)[\s\u202f]*([AaPp]\.?\s?[Mm]\.?)$/);
  return m ? { hm: m[1], ap: m[2] } : { hm: t, ap: "" };
};
