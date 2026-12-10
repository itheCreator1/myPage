// Weather page behaviour: search, geolocation, units, and rendering into the
// shells from src/components/weather/*. Elements are found by data-* hooks.
import { getForecast, searchCities, type Forecast, type Place, type Units } from '../lib/weather/api';
import { renderHourlyChart, type HourPoint } from '../lib/weather/chart';
import { describe } from '../lib/weather/codes';
import { formatDayTime, formatWeekday, temp, windUnit } from '../lib/weather/format';

const UNITS_KEY = 'weather-units';

const $ = <T extends Element = HTMLElement>(hook: string) =>
  document.querySelector<T>(`[data-weather="${hook}"]`)!;

const query = $<HTMLInputElement>('query');
const results = $('results');
const locate = $<HTMLButtonElement>('locate');
const status = $('status');
const unitButtons = document.querySelectorAll<HTMLButtonElement>('[data-units]');

let units: Units = localStorage.getItem(UNITS_KEY) === 'imperial' ? 'imperial' : 'metric';
let place: Place | null = null;
let matches: Place[] = [];
let searchController: AbortController | null = null;
let forecastController: AbortController | null = null;

// ---------- status line ----------

function setStatus(message: string, isError = false) {
  status.textContent = message;
  status.toggleAttribute('data-error', isError);
}

// ---------- city search ----------

function showResults(list: Place[]) {
  matches = list;
  results.replaceChildren(
    ...list.map((p, i) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.index = String(i);
      button.append(p.name);
      if (p.detail) {
        const detail = document.createElement('span');
        detail.className = 'detail';
        detail.textContent = ` · ${p.detail}`;
        button.append(detail);
      }
      li.append(button);
      return li;
    }),
  );
  results.hidden = list.length === 0;
}

function hideResults() {
  results.hidden = true;
}

async function runSearch(text: string) {
  searchController?.abort();
  if (text.length < 2) {
    showResults([]);
    return;
  }
  searchController = new AbortController();
  try {
    const found = await searchCities(text, searchController.signal);
    showResults(found);
    setStatus(found.length ? '' : `No places found for “${text}”.`);
  } catch (error) {
    if ((error as Error).name !== 'AbortError') setStatus('Could not search right now. Try again.', true);
  }
}

let debounce: ReturnType<typeof setTimeout>;
query.addEventListener('input', () => {
  clearTimeout(debounce);
  debounce = setTimeout(() => runSearch(query.value.trim()), 300);
});

query.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && matches.length) {
    event.preventDefault();
    choose(matches[0]);
  } else if (event.key === 'ArrowDown' && !results.hidden) {
    event.preventDefault();
    results.querySelector('button')?.focus();
  } else if (event.key === 'Escape') {
    hideResults();
  }
});

results.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-index]');
  if (button) choose(matches[Number(button.dataset.index)]);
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
    hideResults();
    query.focus();
  }
});

document.addEventListener('click', (event) => {
  if (!(event.target as Element).closest('.combo')) hideResults();
});

function choose(chosen: Place) {
  hideResults();
  query.value = chosen.name;
  place = chosen;
  loadForecast();
}

// ---------- my location ----------

locate.addEventListener('click', () => {
  if (!('geolocation' in navigator)) {
    setStatus('Your browser does not support location.', true);
    return;
  }
  setStatus('Finding your location…');
  locate.disabled = true;
  navigator.geolocation.getCurrentPosition(
    (position) => {
      locate.disabled = false;
      query.value = '';
      place = {
        name: 'Your location',
        detail: '',
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      loadForecast();
    },
    (error) => {
      locate.disabled = false;
      setStatus(
        error.code === error.PERMISSION_DENIED
          ? 'Location permission was denied. Search for a city instead.'
          : 'Could not get your location. Search for a city instead.',
        true,
      );
    },
    { timeout: 10000, maximumAge: 10 * 60 * 1000 },
  );
});

// ---------- units ----------

function showUnits() {
  unitButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.units === units)));
}

unitButtons.forEach((button) =>
  button.addEventListener('click', () => {
    const chosen = button.dataset.units as Units;
    if (chosen === units) return;
    units = chosen;
    localStorage.setItem(UNITS_KEY, units);
    showUnits();
    if (place) loadForecast();
  }),
);

// ---------- forecast ----------

async function loadForecast() {
  if (!place) return;
  const requested = place;
  forecastController?.abort();
  forecastController = new AbortController();
  setStatus(`Loading weather for ${requested.name}…`);
  try {
    const forecast = await getForecast(
      requested.latitude,
      requested.longitude,
      units,
      forecastController.signal,
    );
    render(requested, forecast);
    setStatus('');
  } catch (error) {
    if ((error as Error).name !== 'AbortError') setStatus('Could not load the weather. Try again.', true);
  }
}

function render(p: Place, f: Forecast) {
  renderCurrent(p, f);
  renderHourly(f);
  renderDaily(f);
}

function renderCurrent(p: Place, f: Forecast) {
  const c = f.current;
  const condition = describe(c.weather_code, c.is_day === 1);
  $('empty').hidden = true;
  $('current-body').hidden = false;
  $('place').textContent = p.name;
  $('place-detail').textContent = p.detail;
  $('time').textContent = `Local time: ${formatDayTime(c.time)}`;
  $('emoji').textContent = condition.emoji;
  $('temp').textContent = temp(c.temperature_2m);
  $('condition').textContent = condition.label;
  $('feels').textContent = temp(c.apparent_temperature);
  $('humidity').textContent = `${c.relative_humidity_2m}%`;
  $('wind').textContent = `${Math.round(c.wind_speed_10m)} ${windUnit(units)}`;
}

function renderHourly(f: Forecast) {
  // Start at the place's current hour ("2026-12-10T19:15" → "2026-12-10T19:00").
  const hourNow = `${f.current.time.slice(0, 13)}:00`;
  const start = Math.max(f.hourly.time.indexOf(hourNow), 0);
  const hours: HourPoint[] = f.hourly.time.slice(start, start + 25).map((time, i) => ({
    time,
    temperature: f.hourly.temperature_2m[start + i],
    rain: f.hourly.precipitation_probability[start + i] ?? 0,
  }));
  renderHourlyChart($<SVGSVGElement>('chart'), hours);
  $('hourly').hidden = false;
}

function renderDaily(f: Forecast) {
  const d = f.daily;
  $('days').replaceChildren(
    ...d.time.map((date, i) => {
      const condition = describe(d.weather_code[i]);
      const li = document.createElement('li');
      const cell = (className: string, text: string) => {
        const span = document.createElement('span');
        span.className = className;
        span.textContent = text;
        return span;
      };
      const range = cell('range', '');
      range.append(cell('min', temp(d.temperature_2m_min[i])), ' / ', temp(d.temperature_2m_max[i]));
      const emoji = cell('emoji', condition.emoji);
      emoji.title = condition.label;
      li.append(
        cell('day', formatWeekday(date, i)),
        emoji,
        cell('label', condition.label),
        cell('rain', `💧 ${d.precipitation_probability_max[i] ?? 0}%`),
        range,
      );
      return li;
    }),
  );
  $('daily').hidden = false;
}

showUnits();
