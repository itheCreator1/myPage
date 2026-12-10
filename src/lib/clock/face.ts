// Analog clock hand angles, in degrees clockwise from 12. Every hand moves continuously.

export interface HandAngles {
  hour: number;
  minute: number;
  second: number;
}

export function handAngles(date: Date): HandAngles {
  const second = date.getSeconds() + date.getMilliseconds() / 1000;
  const minute = date.getMinutes() + second / 60;
  const hour = (date.getHours() % 12) + minute / 60;
  return { hour: hour * 30, minute: minute * 6, second: second * 6 };
}
