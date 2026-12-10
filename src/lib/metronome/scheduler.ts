// The metronome engine: a Web Audio lookahead scheduler.
//
// setInterval alone drifts and stutters. Instead a short timer wakes up often and
// books every click due in the next `lookahead` seconds on the audio clock, which
// then plays them sample-accurately even when the main thread is busy.
import { playClick, type ClickKind } from './click';
import type { Settings } from './settings';

/** One scheduled click, for drawing. `time` is on the audio clock. */
export interface Tick {
  beat: number;
  /** 0 on the beat itself, 1… for subdivisions. */
  sub: number;
  time: number;
  /** null when the beat is muted. */
  kind: ClickKind | null;
}

const WAKE_EVERY_MS = 25;
/** How far ahead to book while the tab is visible / hidden (hidden tabs slow timers). */
export const LOOKAHEAD_VISIBLE = 0.1;
export const LOOKAHEAD_HIDDEN = 1.5;

export class Metronome {
  onTick?: (tick: Tick) => void;
  /** Seconds of clicks booked ahead. Raise it while the tab is hidden. */
  lookahead = LOOKAHEAD_VISIBLE;

  private ctx: AudioContext | null = null;
  private output: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private nextTime = 0;
  private beat = 0;
  private sub = 0;

  constructor(private settings: Settings) {}

  get playing(): boolean {
    return this.timer !== undefined;
  }

  /** The audio-clock time being heard right now (accounts for output latency where supported). */
  get audibleTime(): number {
    if (!this.ctx) return 0;
    const heard = this.ctx.getOutputTimestamp?.().contextTime;
    return heard && heard > 0 ? heard : this.ctx.currentTime;
  }

  /** Must be called from a user gesture the first time: browsers only allow audio after one. */
  async start(): Promise<void> {
    if (this.playing) return;
    this.ctx ??= new AudioContext();
    await this.ctx.resume();
    // A fresh output per run, so stop() can silence clicks already booked.
    this.output = this.ctx.createGain();
    this.output.gain.value = this.settings.volume;
    this.output.connect(this.ctx.destination);
    this.beat = 0;
    this.sub = 0;
    this.nextTime = this.ctx.currentTime + 0.05;
    this.timer = setInterval(() => this.schedule(), WAKE_EVERY_MS);
    this.schedule();
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.output?.disconnect();
    this.output = null;
  }

  /** New settings apply from the next click; no restart needed. */
  update(settings: Settings): void {
    this.settings = settings;
    if (this.ctx && this.output) this.output.gain.setTargetAtTime(settings.volume, this.ctx.currentTime, 0.01);
  }

  private schedule(): void {
    const ctx = this.ctx!;
    // If the timer was held up for too long, skip ahead instead of firing a burst of late clicks.
    if (this.nextTime < ctx.currentTime) this.nextTime = ctx.currentTime + 0.02;
    while (this.nextTime < ctx.currentTime + this.lookahead) {
      this.book(ctx);
      this.advance();
    }
  }

  private book(ctx: AudioContext): void {
    const { accents } = this.settings;
    const accent = accents[this.beat];
    let kind: ClickKind | null = null;
    if (accent !== 'mute') kind = this.sub > 0 ? 'sub' : accent === 'accent' ? 'accent' : 'beat';
    if (kind && this.output) playClick(ctx, this.output, this.nextTime, kind);
    this.onTick?.({ beat: this.beat, sub: this.sub, time: this.nextTime, kind });
  }

  private advance(): void {
    const { bpm, subdivision, beats } = this.settings;
    this.nextTime += 60 / bpm / subdivision;
    this.sub += 1;
    if (this.sub >= subdivision) {
      this.sub = 0;
      this.beat += 1;
    }
    if (this.beat >= beats) this.beat = 0;
  }
}
