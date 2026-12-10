// Durations, offsets and clock text, in the visitor's locale where it matters.

const pad = (n: number) => String(n).padStart(2, '0');

/** "05:07", "1:02:03", or with centiseconds "05:07.42". Hours only appear when needed. */
export function formatDuration(ms: number, { centis = false } = {}): string {
  const total = Math.max(0, Math.floor(ms));
  const seconds = Math.floor(total / 1000);
  const h = Math.floor(seconds / 3600);
  const m = Math.floor(seconds / 60) % 60;
  const s = seconds % 60;
  const base = h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  return centis ? `${base}.${pad(Math.floor(total / 10) % 100)}` : base;
}

/** A difference from your time: "same time", "+7 h", "−5 h 30 min", "+45 min". */
export function formatOffset(minutes: number): string {
  if (minutes === 0) return 'same time';
  const sign = minutes > 0 ? '+' : '−';
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  return `${sign}${[h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ')}`;
}

const timeWithSeconds = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const longDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const zoneTimes = new Map<string, Intl.DateTimeFormat>();

export const formatTimeWithSeconds = (date: Date) => timeWithSeconds.format(date);
export const formatLongDate = (date: Date) => longDate.format(date);

/** Hours and minutes in another time zone, e.g. "21:30" or "9:30 PM". */
export function formatTimeIn(zone: string, date: Date): string {
  let format = zoneTimes.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: zone });
    zoneTimes.set(zone, format);
  }
  return format.format(date);
}
