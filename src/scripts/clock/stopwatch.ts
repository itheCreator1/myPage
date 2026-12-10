// Stopwatch tab: buttons, the running display and the lap table. State is saved so
// it keeps running across reloads.
import { formatDuration } from '../../lib/clock/format';
import { load, save } from '../../lib/clock/storage';
import * as sw from '../../lib/clock/stopwatch';

const KEY = 'clock-stopwatch';

const $ = <T extends Element = HTMLElement>(hook: string) =>
  document.querySelector<T>(`[data-clock="${hook}"]`)!;

const display = $('sw-display');
const toggleButton = $<HTMLButtonElement>('sw-toggle');
const lapButton = $<HTMLButtonElement>('sw-lap');
const resetButton = $<HTMLButtonElement>('sw-reset');
const lapsTable = $('sw-laps-table');
const laps = $('sw-laps');

let state = load(KEY, sw.validateStopwatch, sw.emptyStopwatch);
let frame = 0;
let active = false;

function update(next: sw.StopwatchState) {
  state = next;
  save(KEY, state);
  render();
}

function render() {
  const running = sw.isRunning(state);
  const elapsed = sw.elapsed(state, Date.now());
  toggleButton.textContent = running ? 'Pause' : elapsed > 0 ? 'Resume' : 'Start';
  lapButton.disabled = !running;
  resetButton.disabled = !running && elapsed === 0;
  renderLaps();
  draw();
}

function renderLaps() {
  const rows = sw.lapRows(state);
  const extremes = sw.lapExtremes(rows);
  lapsTable.hidden = rows.length === 0;
  laps.replaceChildren(
    ...rows.reverse().map((row) => {
      const tr = document.createElement('tr');
      const name = document.createElement('td');
      name.textContent = `Lap ${row.number}`;
      if (extremes?.fastest === row.number || extremes?.slowest === row.number) {
        const fastest = extremes.fastest === row.number;
        tr.toggleAttribute(fastest ? 'data-fastest' : 'data-slowest', true);
        const badge = document.createElement('span');
        badge.className = 'badge';
        badge.textContent = fastest ? 'fastest' : 'slowest';
        name.append(badge);
      }
      const split = document.createElement('td');
      split.textContent = formatDuration(row.split, { centis: true });
      const total = document.createElement('td');
      total.textContent = formatDuration(row.total, { centis: true });
      tr.append(name, split, total);
      return tr;
    }),
  );
}

/** Redraws the time; keeps going every frame while running and visible. */
function draw() {
  cancelAnimationFrame(frame);
  display.textContent = formatDuration(sw.elapsed(state, Date.now()), { centis: true });
  if (active && sw.isRunning(state)) frame = requestAnimationFrame(draw);
}

toggleButton.addEventListener('click', () => {
  const now = Date.now();
  update(sw.isRunning(state) ? sw.pause(state, now) : sw.start(state, now));
});
lapButton.addEventListener('click', () => update(sw.lap(state, Date.now())));
resetButton.addEventListener('click', () => update(sw.reset()));

export const stopwatch = {
  activate() {
    active = true;
    render();
  },
  deactivate() {
    active = false;
    cancelAnimationFrame(frame);
  },
};
