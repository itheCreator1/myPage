import { formatHour, temp } from './format';

export interface HourPoint {
  time: string;
  temperature: number;
  /** Chance of rain, 0–100. */
  rain: number;
}

// Drawing area in SVG units; the SVG scales to the container width.
const WIDTH = 600;
const HEIGHT = 200;
const PAD_X = 20;
const LINE_TOP = 30; // highest temperature sits here
const LINE_BOTTOM = 110; // lowest temperature sits here
const BARS_BOTTOM = 170; // rain bars grow up from here
const BARS_MAX = 40; // a 100% bar is this tall
const LABEL_EVERY = 3; // label every 3rd hour

/** Draws a temperature line over rain-chance bars into `svg`. Colors come from CSS. */
export function renderHourlyChart(svg: SVGSVGElement, hours: HourPoint[]): void {
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
  if (hours.length < 2) {
    svg.innerHTML = '';
    return;
  }

  const temps = hours.map((h) => h.temperature);
  const min = Math.min(...temps);
  const range = Math.max(...temps) - min || 1;
  const step = (WIDTH - PAD_X * 2) / (hours.length - 1);
  const x = (i: number) => PAD_X + i * step;
  const y = (t: number) => LINE_BOTTOM - ((t - min) / range) * (LINE_BOTTOM - LINE_TOP);
  const barWidth = Math.max(step * 0.6, 2);

  const bars = hours
    .map((h, i) => {
      const height = (h.rain / 100) * BARS_MAX;
      return `<rect class="rain" x="${x(i) - barWidth / 2}" y="${BARS_BOTTOM - height}" width="${barWidth}" height="${height}" rx="1.5"><title>${h.rain}% chance of rain</title></rect>`;
    })
    .join('');

  const points = hours.map((h, i) => `${x(i)},${y(h.temperature)}`).join(' ');

  const labels = hours
    .map((h, i) => {
      if (i % LABEL_EVERY !== 0) return '';
      return (
        `<circle class="dot" cx="${x(i)}" cy="${y(h.temperature)}" r="3" />` +
        `<text class="temp" x="${x(i)}" y="${y(h.temperature) - 10}">${temp(h.temperature)}</text>` +
        `<text class="hour" x="${x(i)}" y="${HEIGHT - 8}">${formatHour(h.time)}</text>`
      );
    })
    .join('');

  svg.innerHTML =
    `<line class="baseline" x1="${PAD_X}" x2="${WIDTH - PAD_X}" y1="${BARS_BOTTOM}" y2="${BARS_BOTTOM}" />` +
    bars +
    `<polyline class="line" points="${points}" />` +
    labels;
}
