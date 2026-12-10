// The timer's end chime: three soft beeps, booked ahead on the audio clock. Audio
// keeps its own time even when the browser slows timers in a background tab.

const BEEPS = 3;
const GAP = 0.35; // seconds between beeps
const LENGTH = 0.3;

/** Books the chime at audio-clock time `at`. Returns a function that cancels it. */
export function bookChime(ctx: AudioContext, at: number): () => void {
  const output = ctx.createGain();
  output.gain.value = 0.5;
  output.connect(ctx.destination);

  for (let i = 0; i < BEEPS; i++) {
    const t = at + i * GAP;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = i === BEEPS - 1 ? 1175 : 880; // A5, A5, then D6
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(1, t + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.001, t + LENGTH);
    osc.connect(envelope).connect(output);
    osc.start(t);
    osc.stop(t + LENGTH + 0.02);
  }
  return () => output.disconnect();
}
