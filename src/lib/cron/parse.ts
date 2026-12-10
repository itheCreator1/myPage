// Parses standard 5-field cron expressions (Vixie cron, as on Linux) and the @ macros.

export type FieldKey = 'minute' | 'hour' | 'dayOfMonth' | 'month' | 'dayOfWeek';

export interface FieldDef {
  key: FieldKey;
  label: string;
  min: number;
  max: number;
  /** Names accepted instead of numbers; names[i] means min + i. */
  names?: string[];
}

export const FIELDS: FieldDef[] = [
  { key: 'minute', label: 'Minute', min: 0, max: 59 },
  { key: 'hour', label: 'Hour', min: 0, max: 23 },
  { key: 'dayOfMonth', label: 'Day of month', min: 1, max: 31 },
  {
    key: 'month',
    label: 'Month',
    min: 1,
    max: 12,
    names: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
  },
  // 0 and 7 are both Sunday.
  { key: 'dayOfWeek', label: 'Day of week', min: 0, max: 7, names: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] },
];

/** One comma-separated piece of a field: `*`, `5`, `1-5`, `*\/15`, `1-30/5` or `5/10`. */
export interface Part {
  start: number;
  end: number;
  step: number;
}

export interface Field {
  def: FieldDef;
  raw: string;
  parts: Part[];
  /** Every value the field allows. Day of week uses 0–6 (7 is stored as 0). */
  values: Set<number>;
}

export type Fields = Record<FieldKey, Field>;

export type Cron =
  | { kind: 'schedule'; fields: Fields; macro?: string }
  | { kind: 'reboot' };

export class CronError extends Error {
  constructor(
    message: string,
    /** The field the problem is in, when there is one. */
    public field?: FieldKey,
  ) {
    super(message);
    this.name = 'CronError';
  }
}

const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

export function parseCron(text: string): Cron {
  const trimmed = text.trim();
  if (!trimmed) throw new CronError('Type a cron expression, like */15 * * * *');

  if (trimmed.startsWith('@')) {
    const name = trimmed.toLowerCase();
    if (name === '@reboot') return { kind: 'reboot' };
    const expanded = MACROS[name];
    if (!expanded) {
      throw new CronError(`Unknown macro ${trimmed}. Try @hourly, @daily, @weekly, @monthly, @yearly or @reboot.`);
    }
    return { kind: 'schedule', fields: parseFields(expanded), macro: name };
  }
  return { kind: 'schedule', fields: parseFields(trimmed) };
}

/**
 * Vixie cron's day rule: when neither day field starts with `*`, a day matches if
 * EITHER the day of month or the day of week matches. Otherwise both must match.
 */
export function usesEitherDayRule(fields: Fields): boolean {
  return !fields.dayOfMonth.raw.startsWith('*') && !fields.dayOfWeek.raw.startsWith('*');
}

/** True when the field is a bare `*`. */
export const isEvery = (field: Field) => field.raw === '*';

function parseFields(text: string): Fields {
  const raws = text.split(/\s+/);
  if (raws.length !== 5) {
    throw new CronError(`Expected 5 fields (minute hour day month weekday), got ${raws.length}.`);
  }
  return Object.fromEntries(FIELDS.map((def, i) => [def.key, parseField(def, raws[i])])) as Fields;
}

function parseField(def: FieldDef, raw: string): Field {
  const parts = raw.split(',').map((text) => parsePart(def, text));
  const values = new Set<number>();
  for (const { start, end, step } of parts) {
    for (let v = start; v <= end; v += step) values.add(def.key === 'dayOfWeek' && v === 7 ? 0 : v);
  }
  return { def, raw, parts, values };
}

function parsePart(def: FieldDef, text: string): Part {
  const fail = (message: string) => new CronError(`${def.label}: ${message}`, def.key);
  if (!text) throw fail('empty value (check for a stray comma).');

  const [range, stepText, extra] = text.split('/');
  if (extra !== undefined) throw fail(`“${text}” has more than one “/”.`);

  let step = 1;
  if (stepText !== undefined) {
    if (!/^\d+$/.test(stepText)) throw fail(`the step “${stepText}” is not a number.`);
    step = Number(stepText);
    if (step === 0) throw fail('a step of 0 never matches.');
  }

  if (range === '*') return { start: def.min, end: def.max, step };

  const [from, to, more] = range.split('-');
  if (more !== undefined) throw fail(`“${range}” is not a valid range.`);
  const start = parseValue(def, from, fail);
  // "5/10" means from 5 to the end of the field.
  const end = to !== undefined ? parseValue(def, to, fail) : stepText !== undefined ? def.max : start;
  if (start > end) throw fail(`the range ${range} goes backwards.`);
  return { start, end, step };
}

function parseValue(def: FieldDef, text: string, fail: (message: string) => CronError): number {
  if (/^\d+$/.test(text)) {
    const n = Number(text);
    if (n < def.min || n > def.max) throw fail(`${n} is out of range (${def.min}–${def.max}).`);
    return n;
  }
  const index = def.names?.indexOf(text.toUpperCase()) ?? -1;
  if (index >= 0) return def.min + index;
  const names = def.names ? ` or ${def.names[0]}–${def.names[def.names.length - 1]}` : '';
  throw fail(`“${text}” is not a valid value. Use ${def.min}–${def.max}${names}.`);
}
