export interface Quote {
  text: string;
  author: string;
}

/** A random index in 0..count-1 that differs from `current` (unless there is only one). */
export function pickOther(count: number, current: number, random: () => number = Math.random): number {
  if (count < 2) return 0;
  let i: number;
  do {
    i = Math.floor(random() * count);
  } while (i === current);
  return i;
}

/** The text put on the clipboard: "Quote" — Author */
export const formatForCopy = (quote: Quote) => `"${quote.text}" — ${quote.author}`;
