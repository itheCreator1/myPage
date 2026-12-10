// Metronome settings: defaults, validation and saving to localStorage.
import { MAX_BPM, MIN_BPM } from './tempo';

/** Clicks per beat: 1 = none, 2 = eighths, 3 = triplets, 4 = sixteenths. */
export type Subdivision = 1 | 2 | 3 | 4;
export type Accent = 'accent' | 'normal' | 'mute';

export const MAX_BEATS = 12;
const KEY = 'metronome-settings';

export interface Settings {
  bpm: number;
  beats: number;
  subdivision: Subdivision;
  /** 0–1. */
  volume: number;
  /** One entry per possible beat (MAX_BEATS), so the pattern survives changing the bar length. */
  accents: Accent[];
}

export const defaultSettings = (): Settings => ({
  bpm: 120,
  beats: 4,
  subdivision: 1,
  volume: 0.8,
  accents: ['accent', ...Array<Accent>(MAX_BEATS - 1).fill('normal')],
});

/** Keeps every valid stored value and falls back to the default for the rest. */
export function validateSettings(raw: unknown): Settings {
  const d = defaultSettings();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const int = (v: unknown, min: number, max: number, fallback: number) =>
    typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fallback;
  const accents =
    Array.isArray(r.accents) &&
    r.accents.length === MAX_BEATS &&
    r.accents.every((a) => a === 'accent' || a === 'normal' || a === 'mute')
      ? (r.accents as Accent[])
      : d.accents;
  return {
    bpm: int(r.bpm, MIN_BPM, MAX_BPM, d.bpm),
    beats: int(r.beats, 1, MAX_BEATS, d.beats),
    subdivision: int(r.subdivision, 1, 4, d.subdivision) as Subdivision,
    volume: typeof r.volume === 'number' && r.volume >= 0 && r.volume <= 1 ? r.volume : d.volume,
    accents,
  };
}

export function loadSettings(): Settings {
  try {
    return validateSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(settings: Settings): void {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
