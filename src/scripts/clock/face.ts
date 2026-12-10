// Clock tab: turns the analog hands every frame and updates the digital time.
import { handAngles } from '../../lib/clock/face';
import { formatLongDate, formatTimeWithSeconds } from '../../lib/clock/format';
import { localZone } from '../../lib/clock/zones';

const $ = <T extends Element = HTMLElement>(hook: string) =>
  document.querySelector<T>(`[data-clock="${hook}"]`)!;

const hourHand = $<SVGLineElement>('hand-hour');
const minuteHand = $<SVGLineElement>('hand-minute');
const secondHand = $<SVGLineElement>('hand-second');
const time = $('face-time');
const date = $('face-date');
const zone = $('face-zone');

let frame = 0;
let lastSecond = -1;

function draw() {
  const now = new Date();
  const angles = handAngles(now);
  hourHand.setAttribute('transform', `rotate(${angles.hour} 100 100)`);
  minuteHand.setAttribute('transform', `rotate(${angles.minute} 100 100)`);
  secondHand.setAttribute('transform', `rotate(${angles.second} 100 100)`);
  if (now.getSeconds() !== lastSecond) {
    lastSecond = now.getSeconds();
    time.textContent = formatTimeWithSeconds(now);
    date.textContent = formatLongDate(now);
  }
  frame = requestAnimationFrame(draw);
}

export const face = {
  activate() {
    zone.textContent = localZone().replace(/_/g, ' ');
    lastSecond = -1;
    draw();
  },
  deactivate() {
    cancelAnimationFrame(frame);
  },
};
