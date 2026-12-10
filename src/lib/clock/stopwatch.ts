// Stopwatch state. Times are wall-clock milliseconds (Date.now()), so a saved
// stopwatch keeps running across reloads. Every function returns a new state.

export interface StopwatchState {
  /** When the current run started, or null when stopped. */
  startedAt: number | null;
  /** Time from earlier runs, before the last pause. */
  banked: number;
  /** Total elapsed time at each lap press. */
  laps: number[];
}

export interface LapRow {
  number: number;
  /** This lap's own time. */
  split: number;
  /** Elapsed time when the lap was pressed. */
  total: number;
}

export const emptyStopwatch = (): StopwatchState => ({ startedAt: null, banked: 0, laps: [] });

export const isRunning = (s: StopwatchState) => s.startedAt !== null;

export const elapsed = (s: StopwatchState, now: number) =>
  s.banked + (s.startedAt !== null ? Math.max(0, now - s.startedAt) : 0);

export const start = (s: StopwatchState, now: number): StopwatchState =>
  isRunning(s) ? s : { ...s, startedAt: now };

export const pause = (s: StopwatchState, now: number): StopwatchState =>
  isRunning(s) ? { ...s, banked: elapsed(s, now), startedAt: null } : s;

export const lap = (s: StopwatchState, now: number): StopwatchState =>
  isRunning(s) ? { ...s, laps: [...s.laps, elapsed(s, now)] } : s;

export const reset = emptyStopwatch;

export const lapRows = (s: StopwatchState): LapRow[] =>
  s.laps.map((total, i) => ({ number: i + 1, split: total - (s.laps[i - 1] ?? 0), total }));

/** Lap numbers of the fastest and slowest laps, once there are at least 3. */
export function lapExtremes(rows: LapRow[]): { fastest: number; slowest: number } | null {
  if (rows.length < 3) return null;
  const bySplit = [...rows].sort((a, b) => a.split - b.split);
  return { fastest: bySplit[0].number, slowest: bySplit[bySplit.length - 1].number };
}

export function validateStopwatch(raw: unknown): StopwatchState | null {
  const r = raw as Partial<StopwatchState> | null;
  const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!r || typeof r !== 'object') return null;
  if (!(r.startedAt === null || isTime(r.startedAt))) return null;
  if (!isTime(r.banked) || !Array.isArray(r.laps) || !r.laps.every(isTime)) return null;
  return { startedAt: r.startedAt, banked: r.banked, laps: r.laps };
}
