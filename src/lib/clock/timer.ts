// Countdown timer state. Times are wall-clock milliseconds (Date.now()), so a saved
// timer survives reloads. Every function returns a new state.

export interface TimerState {
  /** The length that was set. */
  duration: number;
  /** When it reaches zero, while running; null when idle or paused. */
  endsAt: number | null;
  /** Time left while idle or paused. */
  left: number;
}

export type TimerStatus = 'idle' | 'running' | 'paused' | 'done';

export const MAX_DURATION = 24 * 3_600_000 - 1000; // 23:59:59

export const newTimer = (duration: number): TimerState => ({ duration, endsAt: null, left: duration });

export const remaining = (t: TimerState, now: number) =>
  t.endsAt !== null ? Math.max(0, t.endsAt - now) : t.left;

export const progress = (t: TimerState, now: number) => (t.duration ? remaining(t, now) / t.duration : 0);

export function status(t: TimerState, now: number): TimerStatus {
  if (t.endsAt !== null) return now >= t.endsAt ? 'done' : 'running';
  return t.left < t.duration ? 'paused' : 'idle';
}

export const start = (t: TimerState, now: number): TimerState =>
  t.endsAt !== null || t.left <= 0 ? t : { ...t, endsAt: now + t.left };

export const pause = (t: TimerState, now: number): TimerState =>
  t.endsAt === null ? t : { ...t, endsAt: null, left: remaining(t, now) };

export const reset = (t: TimerState): TimerState => newTimer(t.duration);

export function validateTimer(raw: unknown): TimerState | null {
  const r = raw as Partial<TimerState> | null;
  const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (!r || typeof r !== 'object') return null;
  if (!isTime(r.duration) || r.duration <= 0 || r.duration > MAX_DURATION) return null;
  if (!(r.endsAt === null || isTime(r.endsAt))) return null;
  if (!isTime(r.left) || r.left > r.duration) return null;
  return { duration: r.duration, endsAt: r.endsAt, left: r.left };
}
