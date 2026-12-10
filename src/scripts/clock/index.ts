// Clock page wiring: the tabs. Each tool animates only while its tab is shown;
// the timer keeps counting in the background on its own.
import { face } from './face';
import { stopwatch } from './stopwatch';
import { timer } from './timer';
import { world } from './world';

interface Tool {
  activate(): void;
  deactivate(): void;
}

const TOOLS: Record<string, Tool> = { clock: face, world, stopwatch, timer };
const NAMES = Object.keys(TOOLS);
const KEY = 'clock-tab';

const tablist = document.querySelector<HTMLElement>('[data-clock="tablist"]')!;
const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-clock-tab]')];
const panels = [...document.querySelectorAll<HTMLElement>('[data-clock-panel]')];

let current: string | null = null;

function select(name: string, { focus = false } = {}) {
  if (!NAMES.includes(name) || name === current) return;
  if (current) TOOLS[current].deactivate();
  current = name;

  tabs.forEach((tab) => {
    const selected = tab.dataset.clockTab === name;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
  });
  panels.forEach((panel) => (panel.hidden = panel.dataset.clockPanel !== name));

  localStorage.setItem(KEY, name);
  history.replaceState(null, '', `#${name}`);
  TOOLS[name].activate();
}

tabs.forEach((tab) => tab.addEventListener('click', () => select(tab.dataset.clockTab!)));

// Arrow keys, Home and End move between tabs, as in any tab bar.
tablist.addEventListener('keydown', (event) => {
  const index = NAMES.indexOf(current!);
  const target = {
    ArrowRight: (index + 1) % NAMES.length,
    ArrowLeft: (index - 1 + NAMES.length) % NAMES.length,
    Home: 0,
    End: NAMES.length - 1,
  }[event.key];
  if (target === undefined) return;
  event.preventDefault();
  select(NAMES[target], { focus: true });
});

window.addEventListener('hashchange', () => select(location.hash.slice(1)));

const fromHash = location.hash.slice(1);
const saved = localStorage.getItem(KEY) ?? '';
select(NAMES.includes(fromHash) ? fromHash : NAMES.includes(saved) ? saved : 'clock');
