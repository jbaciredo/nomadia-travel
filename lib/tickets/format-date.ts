export const DISPLAY_TIME_ZONE = "Europe/Madrid";

const shortFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: DISPLAY_TIME_ZONE,
  hourCycle: "h23",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const longFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: DISPLAY_TIME_ZONE,
  hourCycle: "h23",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

// The labels are assembled from the parts so they do not depend on the locale's punctuation.
function parts(format: Intl.DateTimeFormat, iso: string) {
  const byType = Object.fromEntries(format.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return byType as Record<Intl.DateTimeFormatPartTypes, string>;
}

/** "6 Feb, 11:58" */
export function formatShortDate(iso: string): string {
  const { day, month, hour, minute } = parts(shortFormat, iso);
  // Some ICU versions abbreviate September as "Sept" in en-GB.
  return `${day} ${month.slice(0, 3)}, ${hour}:${minute}`;
}

/** "Monday 2 February 2026, 10:04" */
export function formatLongDate(iso: string): string {
  const { weekday, day, month, year, hour, minute } = parts(longFormat, iso);
  return `${weekday} ${day} ${month} ${year}, ${hour}:${minute}`;
}
