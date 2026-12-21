/* Times always render in the viewer's own time zone. Passing `undefined` to
   Intl uses the device zone, so callers can keep handing `timeZone` through. */
export function useTimeZone(): { timeZone: string | undefined } {
  return { timeZone: undefined };
}
