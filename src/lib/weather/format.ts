import type { Units } from './api';

// Open-Meteo returns the place's local time without an offset ("2026-12-10T19:00").
// Reading it as UTC and formatting in UTC shows that wall-clock time unchanged,
// whatever the visitor's own time zone is. `undefined` locale = the visitor's
// browser settings, which decides 12h vs 24h.
function asDate(localTime: string): Date {
  return new Date(localTime.length === 10 ? `${localTime}T00:00Z` : `${localTime}Z`);
}

const hourFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', timeZone: 'UTC' });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' });
const fullFormat = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
});

export const formatHour = (time: string) => hourFormat.format(asDate(time));
export const formatDayTime = (time: string) => fullFormat.format(asDate(time));
export const formatWeekday = (date: string, index: number) =>
  index === 0 ? 'Today' : weekdayFormat.format(asDate(date));

export const temp = (value: number) => `${Math.round(value)}°`;
export const windUnit = (units: Units) => (units === 'imperial' ? 'mph' : 'km/h');
