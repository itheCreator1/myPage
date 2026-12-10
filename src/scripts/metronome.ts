// Metronome page behaviour: controls, settings, keyboard shortcuts, and lighting the
// beat dots in time with the audio. Elements are found by data-* hooks.
import { LOOKAHEAD_HIDDEN, LOOKAHEAD_VISIBLE, Metronome, type Tick } from '../lib/metronome/scheduler';
import { loadSettings, saveSettings, type Accent, type Settings, type Subdivision } from '../lib/metronome/settings';
import { clampBpm, TapTempo, tempoName } from '../lib/metronome/tempo';

const $ = <T extends Element = HTMLElement>(hook: string) =>
  document.querySelector<T>(`[data-metronome="${hook}"]`)!;

const bpmOut = $('bpm');
const nameOut = $('name');
const slider = $<HTMLInputElement>('slider');
const dots = $('dots');
const toggleButton = $<HTMLButtonElement>('toggle');
const beatsSelect = $<HTMLSelectElement>('beats');
const subdivisionSelect = $<HTMLSelectElement>('subdivision');
const volume = $<HTMLInputElement>('volume');

const NEXT_ACCENT: Record<Accent, Accent> = { accent: 'normal', normal: 'mute', mute: 'accent' };

const settings = loadSettings();
const metronome = new Metronome(settings);
const tapTempo = new TapTempo();

// ---------- settings ----------

function apply(change: Partial<Settings>) {
  Object.assign(settings, change);
  saveSettings(settings);
  metronome.update(settings);
  render();
}

const setBpm = (bpm: number) => apply({ bpm: clampBpm(bpm) });

function render() {
  bpmOut.textContent = String(settings.bpm);
  nameOut.textContent = tempoName(settings.bpm);
  slider.value = String(settings.bpm);
  beatsSelect.value = String(settings.beats);
  subdivisionSelect.value = String(settings.subdivision);
  volume.value = String(Math.round(settings.volume * 100));
  renderDots();
}

function renderDots() {
  if (dots.children.length !== settings.beats) {
    dots.replaceChildren(
      ...Array.from({ length: settings.beats }, (_, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.index = String(i);
        button.textContent = String(i + 1);
        return button;
      }),
    );
  }
  dots.querySelectorAll<HTMLButtonElement>('button').forEach((button, i) => {
    const accent = settings.accents[i];
    button.dataset.accent = accent;
    button.setAttribute('aria-label', `Beat ${i + 1}: ${accent}`);
  });
}

// ---------- start / stop ----------

let queue: Tick[] = [];
let litUntil = 0;
let frame = 0;

metronome.onTick = (tick) => queue.push(tick);

async function toggle() {
  if (metronome.playing) {
    metronome.stop();
    cancelAnimationFrame(frame);
    queue = [];
    light(null);
  } else {
    await metronome.start();
    frame = requestAnimationFrame(draw);
  }
  toggleButton.textContent = metronome.playing ? 'Stop' : 'Start';
  toggleButton.setAttribute('aria-pressed', String(metronome.playing));
}

/** Lights each beat when it is heard, using the audio clock rather than timers. */
function draw() {
  const now = metronome.audibleTime;
  while (queue.length && queue[0].time <= now) {
    const tick = queue.shift()!;
    if (tick.sub === 0) {
      light(tick.beat);
      litUntil = tick.time + Math.min(0.12, 30 / settings.bpm);
    }
  }
  if (litUntil && now > litUntil) {
    light(null);
    litUntil = 0;
  }
  frame = requestAnimationFrame(draw);
}

function light(beat: number | null) {
  dots.querySelectorAll('button').forEach((b, i) => b.toggleAttribute('data-active', i === beat));
}

function tap() {
  const bpm = tapTempo.tap();
  if (bpm !== null) setBpm(bpm);
}

// ---------- events ----------

toggleButton.addEventListener('click', toggle);
slider.addEventListener('input', () => setBpm(Number(slider.value)));
$('slower').addEventListener('click', (e) => setBpm(settings.bpm - (e.shiftKey ? 10 : 1)));
$('faster').addEventListener('click', (e) => setBpm(settings.bpm + (e.shiftKey ? 10 : 1)));
$('tap').addEventListener('click', tap);
beatsSelect.addEventListener('change', () => apply({ beats: Number(beatsSelect.value) }));
subdivisionSelect.addEventListener('change', () =>
  apply({ subdivision: Number(subdivisionSelect.value) as Subdivision }),
);
volume.addEventListener('input', () => apply({ volume: Number(volume.value) / 100 }));

dots.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-index]');
  if (!button) return;
  const i = Number(button.dataset.index);
  settings.accents[i] = NEXT_ACCENT[settings.accents[i]];
  apply({});
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  // Leave typing and select boxes alone; the slider keeps its own arrow keys.
  const target = event.target as Element;
  if (target.closest('select, textarea, input:not([type=range])')) return;
  const onSlider = target.matches('input[type=range]');

  if (event.key === ' ') {
    event.preventDefault();
    if (!event.repeat) toggle();
  } else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !onSlider) {
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    setBpm(settings.bpm + (event.key === 'ArrowRight' ? step : -step));
  } else if (event.key.toLowerCase() === 't' && !event.repeat) {
    tap();
  }
});

// A focused button would also "click" on Space release; Space is already start/stop.
document.addEventListener('keyup', (event) => {
  if (event.key === ' ' && (event.target as Element).closest('button')) event.preventDefault();
});

// Hidden tabs run timers about once a second, so book further ahead to keep the beat steady.
document.addEventListener('visibilitychange', () => {
  metronome.lookahead = document.hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD_VISIBLE;
});

render();
