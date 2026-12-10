// Works out when a cron schedule runs next, in the visitor's local time.
import { usesEitherDayRule, type Fields } from './parse';

/** How far ahead to look. Enough for rare schedules like Feb 29 on a Monday. */
const SEARCH_YEARS = 30;

export function matchesDay(fields: Fields, day: Date): boolean {
  if (!fields.month.values.has(day.getMonth() + 1)) return false;
  const dom = fields.dayOfMonth.values.has(day.getDate());
  const dow = fields.dayOfWeek.values.has(day.getDay());
  return usesEitherDayRule(fields) ? dom || dow : dom && dow;
}

/** The next `count` run times strictly after `from`. Fewer if the schedule (almost) never runs. */
export function nextRuns(fields: Fields, from: Date, count: number): Date[] {
  const sorted = (values: Set<number>) => [...values].sort((a, b) => a - b);
  const hours = sorted(fields.hour.values);
  const minutes = sorted(fields.minute.values);
  const runs: Date[] = [];

  const day = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const limit = new Date(from.getFullYear() + SEARCH_YEARS, from.getMonth(), from.getDate());

  for (; day < limit; day.setDate(day.getDate() + 1)) {
    if (!matchesDay(fields, day)) continue;
    for (const h of hours) {
      for (const m of minutes) {
        const run = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
        // A time skipped by a daylight-saving jump comes back shifted: cron skips it too.
        if (run.getHours() !== h || run.getMinutes() !== m || run <= from) continue;
        runs.push(run);
        if (runs.length === count) return runs;
      }
    }
  }
  return runs;
}
