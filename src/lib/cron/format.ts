// Date and time formatting in the visitor's locale (which decides 12h vs 24h).

const clockFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const runFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});
const runFormatWithYear = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
const relativeFormat = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** A time of day, e.g. "09:30" or "9:30 AM". */
export const formatClock = (hour: number, minute: number) =>
  clockFormat.format(new Date(2000, 0, 1, hour, minute));

/** A run time, e.g. "Thu, 10 Dec, 21:30". Shows the year only when it isn't this year. */
export const formatRun = (date: Date, now: Date) =>
  (date.getFullYear() === now.getFullYear() ? runFormat : runFormatWithYear).format(date);

/** How far away a run is, e.g. "in 5 minutes", "tomorrow", "in 3 years". */
export function formatRelative(date: Date, now: Date): string {
  const minutes = (date.getTime() - now.getTime()) / 60_000;
  if (minutes < 60) return relativeFormat.format(Math.max(1, Math.ceil(minutes)), 'minute');
  const hours = minutes / 60;
  if (hours < 24) return relativeFormat.format(Math.round(hours), 'hour');
  const days = hours / 24;
  if (days < 45) return relativeFormat.format(Math.round(days), 'day');
  if (days < 365 * 2) return relativeFormat.format(Math.round(days / 30.44), 'month');
  return relativeFormat.format(Math.round(days / 365.25), 'year');
}

/** The visitor's time zone, e.g. "Europe/Athens". */
export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
