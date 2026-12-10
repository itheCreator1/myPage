// Quotes page behaviour: New quote and Copy, rendering into
// src/components/quotes/QuoteCard.astro. Elements are found by data-* hooks.
import quotes from '../data/quotes.json';
import { formatForCopy, pickOther } from '../lib/quotes/pick';

const $ = <T extends Element = HTMLElement>(hook: string) =>
  document.querySelector<T>(`[data-quotes="${hook}"]`)!;

const card = $('card');
const text = $('text');
const author = $('author');
const copy = $<HTMLButtonElement>('copy');

// Start from the quote the static HTML shows.
let current = Number(card.dataset.index ?? -1);

function show(index: number) {
  current = index;
  text.textContent = quotes[index].text;
  author.textContent = `— ${quotes[index].author}`;
}

// Fresh quote on every visit, even though the page is static.
show(pickOther(quotes.length, current));

$('new').addEventListener('click', () => show(pickOther(quotes.length, current)));

let resetTimer: ReturnType<typeof setTimeout>;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(formatForCopy(quotes[current]));
    copy.textContent = 'Copied!';
  } catch {
    copy.textContent = 'Copy failed';
  }
  clearTimeout(resetTimer);
  resetTimer = setTimeout(() => (copy.textContent = 'Copy'), 1500);
});
