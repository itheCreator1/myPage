// Tempo limits, Italian tempo names and tap tempo.

export const MIN_BPM = 20;
export const MAX_BPM = 300;

export const clampBpm = (bpm: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));

/** Upper limits (exclusive) of each traditional tempo marking. */
const NAMES: [number, string][] = [
  [40, 'Grave'],
  [60, 'Largo'],
  [66, 'Larghetto'],
  [76, 'Adagio'],
  [108, 'Andante'],
  [120, 'Moderato'],
  [156, 'Allegro'],
  [176, 'Vivace'],
  [200, 'Presto'],
  [Infinity, 'Prestissimo'],
];

export const tempoName = (bpm: number) => NAMES.find(([limit]) => bpm < limit)![1];

/** Averages the gaps between the last few taps. A long pause starts a new count. */
export class TapTempo {
  private taps: number[] = [];

  constructor(
    private resetAfterMs = 2000,
    private keep = 5, // 5 taps = 4 gaps
  ) {}

  /** Records a tap; returns the tempo once there are two taps, otherwise null. */
  tap(now: number = performance.now()): number | null {
    const last = this.taps[this.taps.length - 1];
    if (last !== undefined && now - last > this.resetAfterMs) this.taps = [];
    this.taps.push(now);
    if (this.taps.length > this.keep) this.taps.shift();
    if (this.taps.length < 2) return null;
    const gap = (this.taps[this.taps.length - 1] - this.taps[0]) / (this.taps.length - 1);
    return clampBpm(60_000 / gap);
  }
}
