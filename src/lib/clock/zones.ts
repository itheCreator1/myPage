// Time zones from the browser's own data (IANA names like "Asia/Tokyo"): search, offsets, dates.

/** A place on the world clock: a time zone and the city name to show for it. */
export interface Place {
  zone: string;
  city: string;
}

const ALL_ZONES: string[] = [...(Intl.supportedValuesOf?.('timeZone') ?? []), 'UTC'];

/** Big cities that aren't time zone names themselves. */
const ALIASES: Place[] = [
  { city: 'San Francisco', zone: 'America/Los_Angeles' },
  { city: 'Seattle', zone: 'America/Los_Angeles' },
  { city: 'Washington', zone: 'America/New_York' },
  { city: 'Boston', zone: 'America/New_York' },
  { city: 'Miami', zone: 'America/New_York' },
  { city: 'Atlanta', zone: 'America/New_York' },
  { city: 'Dallas', zone: 'America/Chicago' },
  { city: 'Houston', zone: 'America/Chicago' },
  { city: 'Montreal', zone: 'America/Toronto' },
  { city: 'Munich', zone: 'Europe/Berlin' },
  { city: 'Frankfurt', zone: 'Europe/Berlin' },
  { city: 'Hamburg', zone: 'Europe/Berlin' },
  { city: 'Barcelona', zone: 'Europe/Madrid' },
  { city: 'Milan', zone: 'Europe/Rome' },
  { city: 'Thessaloniki', zone: 'Europe/Athens' },
  { city: 'Beijing', zone: 'Asia/Shanghai' },
  { city: 'Mumbai', zone: 'Asia/Kolkata' },
  { city: 'Delhi', zone: 'Asia/Kolkata' },
  { city: 'Bangalore', zone: 'Asia/Kolkata' },
  { city: 'Osaka', zone: 'Asia/Tokyo' },
  { city: 'Abu Dhabi', zone: 'Asia/Dubai' },
  { city: 'Canberra', zone: 'Australia/Sydney' },
  { city: 'Rio de Janeiro', zone: 'America/Sao_Paulo' },
];

const PLACES: Place[] = [...ALL_ZONES.map((zone) => ({ zone, city: zoneCity(zone) })), ...ALIASES];

function zoneCity(zone: string) {
  return zone.split('/').pop()!.replace(/_/g, ' ');
}

/** "America/New_York" → "New York". */
export const cityName = zoneCity;

/** "America/Argentina/Buenos_Aires" → "America / Argentina". Empty for "UTC". */
export const regionName = (zone: string) => zone.split('/').slice(0, -1).join(' / ').replace(/_/g, ' ');

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function isValidZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

const normalize = (text: string) => text.toLowerCase().replace(/[_\s]+/g, ' ').trim();

/** Places whose city starts with the query come first, then other matches. */
export function searchPlaces(query: string, limit = 8): Place[] {
  const q = normalize(query);
  if (!q) return [];
  const starts: Place[] = [];
  const contains: Place[] = [];
  for (const place of PLACES) {
    const city = normalize(place.city);
    // Aliases match on their own name only, or "tokyo" would also find Osaka (Asia/Tokyo).
    const zoneMatch = !ALIASES.includes(place) && normalize(place.zone).includes(q);
    if (city.startsWith(q)) starts.push(place);
    else if (city.includes(q) || zoneMatch) contains.push(place);
  }
  const byCity = (a: Place, b: Place) => a.city.localeCompare(b.city);
  return [...starts.sort(byCity), ...contains.sort(byCity)].slice(0, limit);
}

// One formatter per zone gives the date, the hour and the UTC offset.
const partFormats = new Map<string, Intl.DateTimeFormat>();

function partsIn(zone: string, date: Date) {
  let format = partFormats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      hourCycle: 'h23',
      timeZoneName: 'shortOffset',
    });
    partFormats.set(zone, format);
  }
  const parts = Object.fromEntries(format.formatToParts(date).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    offset: parts.timeZoneName, // "GMT", "GMT+9", "GMT-3:30"
  };
}

/** Minutes ahead of UTC in `zone` at `date` (daylight saving included). */
export function zoneOffsetMinutes(zone: string, date: Date): number {
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(partsIn(zone, date).offset);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
}

/** Minutes `zone` is ahead of the visitor's own time. */
export const offsetFromLocal = (zone: string, date: Date) =>
  zoneOffsetMinutes(zone, date) + date.getTimezoneOffset();

/** −1, 0 or +1: is it yesterday, today or tomorrow in `zone` compared with here? */
export function dayDifference(zone: string, date: Date): number {
  const there = partsIn(zone, date);
  const thereDay = Date.UTC(there.year, there.month - 1, there.day);
  const hereDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((thereDay - hereDay) / 86_400_000);
}

/** The hour (0–23) in `zone`, for day/night. */
export const hourIn = (zone: string, date: Date) => partsIn(zone, date).hour;
