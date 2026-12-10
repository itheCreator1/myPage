// A short synthesized click, booked at an exact time on the audio clock. No audio files.

export type ClickKind = 'accent' | 'beat' | 'sub';

const SOUNDS: Record<ClickKind, { frequency: number; gain: number }> = {
  accent: { frequency: 1500, gain: 1 },
  beat: { frequency: 1000, gain: 0.7 },
  sub: { frequency: 800, gain: 0.35 },
};
const LENGTH = 0.05; // seconds

export function playClick(ctx: AudioContext, destination: AudioNode, time: number, kind: ClickKind): void {
  const { frequency, gain } = SOUNDS[kind];
  const osc = ctx.createOscillator();
  const envelope = ctx.createGain();
  osc.frequency.value = frequency;
  // Near-instant attack, then a fast exponential decay: a crisp "tick".
  envelope.gain.setValueAtTime(0, time);
  envelope.gain.linearRampToValueAtTime(gain, time + 0.001);
  envelope.gain.exponentialRampToValueAtTime(0.001, time + LENGTH);
  osc.connect(envelope).connect(destination);
  osc.start(time);
  osc.stop(time + LENGTH + 0.01);
}
