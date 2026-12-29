import type { UpdatesText } from "./config";

/* The day a time falls on where the reader is, for grouping by. */
export const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};
export const yearOf = (iso: string) => String(new Date(iso).getFullYear());

/* Dates and times in the reader's own time zone, each also in full with that zone named. */
export function dates(locale: string | undefined, text: UpdatesText) {
  const as = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, options).format(new Date(iso));
  const recent = (iso: string) => {
    const now = new Date();
    if (dayOf(iso) === dayOf(now.toISOString())) return text.today;
    now.setDate(now.getDate() - 1);
    return dayOf(iso) === dayOf(now.toISOString()) ? text.yesterday : null;
  };
  const date = (iso: string) => as(iso, { day: "numeric", month: "long", year: yearOf(iso) === String(new Date().getFullYear()) ? undefined : "numeric" });
  return {
    day: (iso: string) => recent(iso) ?? date(iso),
    /* What the day's heading doesn't say: the date of today, the weekday of any other. */
    besideDay: (iso: string) => (recent(iso) ? as(iso, { weekday: "short", day: "numeric", month: "short" }) : as(iso, { weekday: "long" })),
    fullDay: (iso: string) => as(iso, { dateStyle: "full" }),
    time: (iso: string) => as(iso, { timeStyle: "short" }),
    full: (iso: string) => as(iso, { dateStyle: "full", timeStyle: "short" }),
    zone: (iso: string) => {
      const parts = new Intl.DateTimeFormat(locale, { timeZoneName: "longGeneric" }).formatToParts(new Date(iso));
      return text.zone(parts.find((p) => p.type === "timeZoneName")?.value ?? "");
    },
  };
}
