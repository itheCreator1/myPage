// Turns a parsed cron expression into an English sentence and short value summaries.
import { isEvery, usesEitherDayRule, type Cron, type Field, type Fields } from './parse';
import { formatClock } from './format';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
/** Up to this many clock times are listed one by one ("At 09:00 and 17:30"). */
const MAX_TIMES = 6;

export function describeCron(cron: Cron): string {
  if (cron.kind === 'reboot') return 'Once, every time the system starts up.';
  const f = cron.fields;
  const pieces = [describeTime(f), describeDays(f), describeMonths(f.month)].filter(Boolean);
  const text = pieces.join(', ');
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

/** The values a field allows, compact: "every value", "0, 15, 30, 45", "Mon–Fri", "1–5, 10". */
export function describeValues(field: Field): string {
  if (isEvery(field)) return 'every value';
  const { key } = field.def;
  if (key === 'month') return compact(sorted(field), (m) => MONTHS[m - 1].slice(0, 3));
  if (key === 'dayOfWeek') return compact(mondayFirst(field), (k) => DAYS[(k + 1) % 7].slice(0, 3));
  return compact(sorted(field), String);
}

// ---------- time of day ----------

function describeTime(f: Fields): string {
  const minute = f.minute;
  const hour = f.hour;

  if (isPlain(minute) && isPlain(hour) && minute.values.size * hour.values.size <= MAX_TIMES) {
    const times = sorted(hour).flatMap((h) => sorted(minute).map((m) => formatClock(h, m)));
    return `at ${list(times)}`;
  }

  const hourPhrase = describeHours(hour);
  if (isPlain(minute)) {
    const mins = sorted(minute);
    const past = hourPhrase ? 'past the hour' : 'past every hour';
    let phrase: string;
    if (mins.length === 1 && mins[0] === 0) phrase = hourPhrase ? 'on the hour' : 'every hour, on the hour';
    else if (mins.length === 1) phrase = `at ${mins[0]} ${mins[0] === 1 ? 'minute' : 'minutes'} ${past}`;
    else phrase = `at minutes ${listOrCompact(minute)} ${past}`;
    return [phrase, hourPhrase].filter(Boolean).join(', ');
  }
  return [describeMinutes(minute), hourPhrase].filter(Boolean).join(', ');
}

function describeMinutes(minute: Field): string {
  if (isEvery(minute)) return 'every minute';
  const step = singleStep(minute);
  if (step) {
    if (step.full) return `every ${step.step} minutes`;
    if (step.toEnd) return `every ${step.step} minutes starting at minute ${step.start}`;
    return `every ${step.step} minutes from minute ${step.start} through ${step.end}`;
  }
  const range = contiguous(sorted(minute));
  if (range) return `every minute from minute ${range[0]} through ${range[1]}`;
  return `at minutes ${compact(sorted(minute), String)}`;
}

/** Empty when every hour is allowed. */
function describeHours(hour: Field): string {
  if (isEvery(hour)) return '';
  const step = singleStep(hour);
  if (step) {
    if (step.full) return `every ${step.step} hours`;
    if (step.toEnd) return `every ${step.step} hours starting at ${formatClock(step.start, 0)}`;
    return `every ${step.step} hours from ${formatClock(step.start, 0)} to ${formatClock(step.end, 0)}`;
  }
  const hours = sorted(hour);
  const range = contiguous(hours);
  if (range) return `between ${formatClock(range[0], 0)} and ${formatClock(range[1], 59)}`;
  if (hours.length === 1) return `during the ${formatClock(hours[0], 0)} hour`;
  if (hours.length <= 4) return `during the ${list(hours.map((h) => formatClock(h, 0)))} hours`;
  return `during hours ${compact(hours, String)}`;
}

// ---------- days and months ----------

function describeDays(f: Fields): string {
  const dom = isEvery(f.dayOfMonth) ? '' : describeDayOfMonth(f.dayOfMonth);
  const dow = isEvery(f.dayOfWeek) ? '' : describeDayOfWeek(f.dayOfWeek);
  if (dom && dow) return usesEitherDayRule(f) ? `${dom} or ${dow}` : `${dom} (${dow} only)`;
  return dom || dow;
}

function describeDayOfMonth(dom: Field): string {
  const days = sorted(dom);
  const range = contiguous(days);
  if (range) return `on the ${ordinal(range[0])} through the ${ordinal(range[1])} of the month`;
  if (days.length <= 5) return `on the ${list(days.map(ordinal))} of the month`;
  const step = singleStep(dom);
  if (step?.full) return `on every ${ordinal(step.step)} day of the month`;
  if (step?.toEnd) return `every ${step.step} days of the month, starting on the ${ordinal(step.start)}`;
  return `on days ${compact(days, String)} of the month`;
}

function describeDayOfWeek(dow: Field): string {
  const keys = mondayFirst(dow); // 0 = Monday … 6 = Sunday
  const name = (k: number) => DAYS[(k + 1) % 7];
  const range = contiguous(keys);
  if (range) return `${name(range[0])} through ${name(range[1])}`;
  return `on ${list(keys.map((k) => `${name(k)}s`))}`;
}

function describeMonths(month: Field): string {
  if (isEvery(month)) return '';
  const months = sorted(month);
  const range = contiguous(months);
  if (range) return `from ${MONTHS[range[0] - 1]} through ${MONTHS[range[1] - 1]}`;
  return `in ${list(months.map((m) => MONTHS[m - 1]))}`;
}

// ---------- helpers ----------

const sorted = (field: Field) => [...field.values].sort((a, b) => a - b);

/** Day-of-week values re-numbered Monday = 0 … Sunday = 6, sorted. */
const mondayFirst = (field: Field) => [...field.values].map((d) => (d + 6) % 7).sort((a, b) => a - b);

/** Only single values, no ranges or steps: "0", "0,30". */
const isPlain = (field: Field) => field.parts.every((p) => p.start === p.end);

/** The field is exactly one stepped part (`*\/15`, `5/10`, `1-30/5`). */
function singleStep(field: Field) {
  if (field.parts.length !== 1 || field.parts[0].step === 1) return null;
  const { start, end, step } = field.parts[0];
  const { min, max } = field.def;
  return { start, end, step, full: start === min && end === max, toEnd: end === max };
}

/** [first, last] when the values are 3 or more consecutive numbers. */
function contiguous(values: number[]): [number, number] | null {
  if (values.length < 3) return null;
  const first = values[0];
  const last = values[values.length - 1];
  return last - first === values.length - 1 ? [first, last] : null;
}

function listOrCompact(field: Field): string {
  const values = sorted(field);
  return values.length <= MAX_TIMES ? list(values.map(String)) : compact(values, String);
}

/** "a", "a and b", "a, b and c". */
function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Sorted values with runs of 3+ shortened: [1,2,3,4,10] → "1–4, 10". */
function compact(values: number[], name: (v: number) => string): string {
  const out: string[] = [];
  for (let i = 0; i < values.length; ) {
    let j = i;
    while (j + 1 < values.length && values[j + 1] === values[j] + 1) j++;
    if (j - i >= 2) out.push(`${name(values[i])}–${name(values[j])}`);
    else for (let k = i; k <= j; k++) out.push(name(values[k]));
    i = j + 1;
  }
  return out.join(', ');
}

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}
