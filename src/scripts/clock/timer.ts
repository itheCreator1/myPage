// Timer tab: set a length, count down, chime at zero. It keeps counting (and shows
// the countdown in the tab title) whichever tab is open. State is saved across reloads.
import { bookChime } from '../../lib/clock/chime';
import { formatDuration } from '../../lib/clock/format';
import { load, save } from '../../lib/clock/storage';
import * as tm from '../../lib/clock/timer';

const KEY = 'clock-timer';
const DEFAULT_MS = 5 * 60_000;

const $ = <T extends Element = HTMLElement>(hook: string) =>
  document.querySelector<T>(`[data-clock="${hook}"]`)!;

const ring = $('timer-ring');
const progress = $<SVGCircleElement>('timer-progress');
const display = $('timer-display');
const done = $('timer-done');
const setup = $<HTMLFieldSetElement>('timer-setup');
const inputs = { h: $<HTMLInputElement>('timer-h'), m: $<HTMLInputElement>('timer-m'), s: $<HTMLInputElement>('timer-s') };
const toggleButton = $<HTMLButtonElement>('timer-toggle');
const resetButton = $<HTMLButtonElement>('timer-reset');
const note = $('timer-note');

const circumference = Number(progress.getAttribute('stroke-dasharray'));
const baseTitle = document.title;

let state = load(KEY, tm.validateTimer, () => tm.newTimer(DEFAULT_MS));
let audio: AudioContext | null = null;
let cancelChime: (() => void) | null = null;

function update(next: tm.TimerState) {
  state = next;
  save(KEY, state);
  render();
}

// ---------- controls ----------

/** Audio may only start from a click, so this is called from click handlers. */
async function unlockAudio(): Promise<AudioContext | null> {
  try {
    audio ??= new AudioContext();
    await audio.resume();
    return audio;
  } catch {
    return null;
  }
}

/** Books the chime for the moment the (running) timer reaches zero. */
function armChime(ctx: AudioContext, at: tm.TimerState) {
  stopChime();
  cancelChime = bookChime(ctx, ctx.currentTime + tm.remaining(at, Date.now()) / 1000);
}

async function startOrResume() {
  const ctx = await unlockAudio();
  const next = tm.start(state, Date.now());
  if (ctx) armChime(ctx, next);
  note.textContent = ctx ? '' : 'Sound is unavailable in this browser; watch for “Time’s up!”.';
  update(next);
}

function stopChime() {
  cancelChime?.();
  cancelChime = null;
}

toggleButton.addEventListener('click', () => {
  const status = tm.status(state, Date.now());
  if (status === 'running') {
    stopChime();
    update(tm.pause(state, Date.now()));
  } else if (status === 'done') {
    stopChime();
    note.textContent = '';
    update(tm.reset(state));
  } else {
    startOrResume();
  }
});

resetButton.addEventListener('click', () => {
  stopChime();
  note.textContent = '';
  update(tm.reset(state));
});

function setDuration(ms: number) {
  update(tm.newTimer(Math.min(ms, tm.MAX_DURATION)));
}

function readInputs() {
  const value = (input: HTMLInputElement, max: number) =>
    Math.min(max, Math.max(0, Math.floor(Number(input.value) || 0)));
  const ms = (value(inputs.h, 23) * 3600 + value(inputs.m, 59) * 60 + value(inputs.s, 59)) * 1000;
  if (ms > 0) setDuration(ms);
}

Object.values(inputs).forEach((input) => input.addEventListener('change', readInputs));

document.querySelectorAll<HTMLButtonElement>('[data-clock-preset]').forEach((button) =>
  button.addEventListener('click', () => setDuration(Number(button.dataset.clockPreset) * 60_000)),
);

// ---------- display ----------

function render() {
  const now = Date.now();
  const status = tm.status(state, now);
  // Count up to the next whole second, like kitchen timers: 4.2 s left shows 00:05.
  const shown = formatDuration(Math.ceil(tm.remaining(state, now) / 1000) * 1000);

  display.textContent = shown;
  progress.setAttribute('stroke-dashoffset', String(circumference * (1 - tm.progress(state, now))));
  done.hidden = status !== 'done';
  ring.toggleAttribute('data-done', status === 'done');
  setup.disabled = status === 'running' || status === 'paused';
  toggleButton.textContent = { idle: 'Start', running: 'Pause', paused: 'Resume', done: 'Dismiss' }[status];
  resetButton.disabled = status === 'idle';

  if (status === 'idle') {
    const total = Math.round(state.duration / 1000);
    inputs.h.value = String(Math.floor(total / 3600));
    inputs.m.value = String(Math.floor(total / 60) % 60);
    inputs.s.value = String(total % 60);
  }
  document.title =
    status === 'done' ? `⏰ Time's up! · ${baseTitle}` : status === 'idle' ? baseTitle : `${shown} · ${baseTitle}`;
}

// Runs whichever tab is open, so the title and the end state stay current.
setInterval(render, 250);

export const timer = {
  activate() {
    render();
  },
  deactivate() {},
};

// After a reload: explain a timer that ended while away, and re-arm the sound
// for one that is still running on the first click anywhere.
const statusAtLoad = tm.status(state, Date.now());
if (statusAtLoad === 'done') {
  note.textContent = 'The timer ended while the page was closed.';
} else if (statusAtLoad === 'running') {
  note.textContent = 'Click anywhere on the page to turn the end sound back on.';
  document.addEventListener(
    'pointerdown',
    async () => {
      const ctx = await unlockAudio();
      if (ctx && tm.status(state, Date.now()) === 'running' && !cancelChime) armChime(ctx, state);
      if (note.textContent?.startsWith('Click anywhere')) note.textContent = '';
    },
    { once: true },
  );
}

render();
