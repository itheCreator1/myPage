// World tab: search for cities, keep the saved list, and tick each card's time.
import { formatOffset, formatTimeIn } from '../../lib/clock/format';
import { load, save } from '../../lib/clock/storage';
import {
  cityName,
  dayDifference,
  hourIn,
  isValidZone,
  localZone,
  offsetFromLocal,
  regionName,
  searchPlaces,
  type Place,
} from '../../lib/clock/zones';

const KEY = 'clock-world-places';
const DEFAULT_PLACES: Place[] = [
  { zone: 'Europe/London', city: 'London' },
  { zone: 'America/New_York', city: 'New York' },
  { zone: 'Asia/Tokyo', city: 'Tokyo' },
];

const $ = <T extends Element = HTMLElement>(hook: string) =>
  document.querySelector<T>(`[data-clock="${hook}"]`)!;

const query = $<HTMLInputElement>('world-query');
const results = $('world-results');
const cards = $('world-cards');

const validate = (raw: unknown): Place[] | null =>
  Array.isArray(raw) &&
  raw.every((p) => p && typeof p.city === 'string' && typeof p.zone === 'string' && isValidZone(p.zone))
    ? (raw as Place[])
    : null;

let places = load(KEY, validate, () => [...DEFAULT_PLACES]);
let matches: Place[] = [];
let timer: ReturnType<typeof setInterval> | undefined;

// ---------- cards ----------

/** Builds the cards; tick() fills in the times. Your own zone always comes first. */
function renderCards() {
  const here = localZone();
  const all = [{ zone: here, city: cityName(here), local: true }, ...places.map((p) => ({ ...p, local: false }))];
  cards.replaceChildren(
    ...all.map((place, i) => {
      const li = document.createElement('li');
      li.dataset.zone = place.zone;
      if (place.local) li.dataset.local = '';

      const city = document.createElement('p');
      city.className = 'city';
      city.textContent = place.local ? `${place.city} (you)` : place.city;
      const region = document.createElement('span');
      region.className = 'detail';
      region.textContent = regionName(place.zone) ? ` · ${regionName(place.zone)}` : '';
      city.append(region);

      const time = document.createElement('p');
      time.className = 'time';
      const diff = document.createElement('p');
      diff.className = 'diff';
      li.append(city, time, diff);

      if (!place.local) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'remove';
        remove.textContent = '✕';
        remove.setAttribute('aria-label', `Remove ${place.city}`);
        remove.dataset.index = String(i - 1);
        li.append(remove);
      }
      return li;
    }),
  );
  tick();
}

function tick() {
  const now = new Date();
  cards.querySelectorAll<HTMLElement>('li').forEach((li) => {
    const zone = li.dataset.zone!;
    const hour = hourIn(zone, now);
    li.querySelector('.time')!.textContent = `${hour >= 6 && hour < 18 ? '☀️' : '🌙'} ${formatTimeIn(zone, now)}`;
    if (li.hasAttribute('data-local')) {
      li.querySelector('.diff')!.textContent = 'Your time';
      return;
    }
    const day = dayDifference(zone, now);
    const dayText = day > 0 ? ', tomorrow' : day < 0 ? ', yesterday' : '';
    li.querySelector('.diff')!.textContent = `${formatOffset(offsetFromLocal(zone, now))}${dayText}`;
  });
}

cards.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button.remove');
  if (!button) return;
  places = places.filter((_, i) => i !== Number(button.dataset.index));
  save(KEY, places);
  renderCards();
  query.focus();
});

// ---------- search ----------

function showResults(list: Place[]) {
  matches = list;
  results.replaceChildren(
    ...list.map((place, i) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.index = String(i);
      button.append(place.city);
      const detail = document.createElement('span');
      detail.className = 'detail';
      detail.textContent = ` · ${place.zone.replace(/_/g, ' ')}`;
      button.append(detail);
      li.append(button);
      return li;
    }),
  );
  results.hidden = list.length === 0;
}

function add(place: Place) {
  if (!places.some((p) => p.city === place.city && p.zone === place.zone)) {
    places = [...places, place];
    save(KEY, places);
    renderCards();
  }
  query.value = '';
  showResults([]);
  query.focus();
}

query.addEventListener('input', () => showResults(searchPlaces(query.value)));

query.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && matches.length) {
    event.preventDefault();
    add(matches[0]);
  } else if (event.key === 'ArrowDown' && !results.hidden) {
    event.preventDefault();
    results.querySelector('button')?.focus();
  } else if (event.key === 'Escape') {
    showResults([]);
  }
});

results.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-index]');
  if (button) add(matches[Number(button.dataset.index)]);
});

results.addEventListener('keydown', (event) => {
  const current = document.activeElement?.closest('li');
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    current?.nextElementSibling?.querySelector('button')?.focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    const previous = current?.previousElementSibling?.querySelector('button');
    previous ? previous.focus() : query.focus();
  } else if (event.key === 'Escape') {
    showResults([]);
    query.focus();
  }
});

document.addEventListener('click', (event) => {
  if (!(event.target as Element).closest('[data-clock-panel="world"] .combo')) showResults([]);
});

export const world = {
  activate() {
    renderCards();
    timer = setInterval(tick, 1000);
  },
  deactivate() {
    clearInterval(timer);
  },
};
