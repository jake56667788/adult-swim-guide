"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export const DEFAULT_TZ = "America/New_York";
export const DEVICE_TZ = "device";
const STORAGE_KEY = "as-guide-tz";

export const TIMEZONES: { value: string; label: string }[] = [
  { value: "America/New_York", label: "New York (Eastern)" },
  { value: "America/Chicago", label: "Chicago (Central)" },
  { value: "America/Denver", label: "Denver (Mountain)" },
  { value: "America/Phoenix", label: "Phoenix (no DST)" },
  { value: "America/Los_Angeles", label: "Los Angeles (Pacific)" },
  { value: "America/Anchorage", label: "Anchorage" },
  { value: "Pacific/Honolulu", label: "Honolulu" },
  { value: "America/Mexico_City", label: "Mexico City" },
  { value: "America/Sao_Paulo", label: "Sao Paulo" },
  { value: "Europe/London", label: "London" },
  { value: "Europe/Paris", label: "Paris / Berlin" },
  { value: "Europe/Moscow", label: "Moscow" },
  { value: "Asia/Dubai", label: "Dubai" },
  { value: "Asia/Kolkata", label: "India" },
  { value: "Asia/Shanghai", label: "China" },
  { value: "Asia/Tokyo", label: "Tokyo" },
  { value: "Australia/Sydney", label: "Sydney" },
  { value: "Pacific/Auckland", label: "Auckland" },
  { value: "UTC", label: "UTC" },
];

const isValid = (v: string | null): v is string =>
  !!v && (v === DEVICE_TZ || TIMEZONES.some((z) => z.value === v));

type TzContext = {
  // What the person picked: an IANA zone, or "device".
  choice: string;
  // What to hand to Intl. Undefined means the device's own zone.
  timeZone: string | undefined;
  setChoice: (v: string) => void;
};

const Ctx = createContext<TzContext>({
  choice: DEFAULT_TZ,
  timeZone: DEFAULT_TZ,
  setChoice: () => {},
});

export function TimeZoneProvider({ children }: { children: ReactNode }) {
  // Start on the default for the server render and first client render, then
  // pick up the saved choice after mount so hydration always matches.
  const [choice, setChoiceState] = useState<string>(DEFAULT_TZ);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isValid(saved)) setChoiceState(saved);
    } catch {
      // Storage can be blocked; the default is fine.
    }
  }, []);

  const setChoice = useCallback((v: string) => {
    if (!isValid(v)) return;
    setChoiceState(v);
    try {
      localStorage.setItem(STORAGE_KEY, v);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const value = useMemo<TzContext>(
    () => ({
      choice,
      timeZone: choice === DEVICE_TZ ? undefined : choice,
      setChoice,
    }),
    [choice, setChoice],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTimeZone = () => useContext(Ctx);
