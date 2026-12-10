// Cron page behaviour: parse what's typed, then render the sentence, the fields
// table and the next runs into src/components/cron/*. Elements are found by data-* hooks.
import { describeCron, describeValues } from '../lib/cron/describe';
import { formatRelative, formatRun, timeZone } from '../lib/cron/format';
import { CronError, parseCron, usesEitherDayRule, type Cron } from '../lib/cron/parse';
import { nextRuns } from '../lib/cron/schedule';

const DEFAULT = '*/15 * * * *';
const RUN_COUNT = 5;

const $ = <T extends Element = HTMLElement>(hook: string) =>
  document.querySelector<T>(`[data-cron="${hook}"]`)!;

const expr = $<HTMLInputElement>('expr');
const status = $('status');
const legend = document.querySelectorAll<HTMLElement>('[data-cron-field]');
const summary = $('summary');
const sentence = $('sentence');
const note = $('note');
const fieldsSection = $('fields-section');
const fields = $('fields');
const runsSection = $('runs-section');
const runs = $('runs');
const never = $('never');

let current: Cron | null = null;

function setError(message: string, field?: string) {
  status.textContent = message;
  status.toggleAttribute('data-error', message !== '');
  expr.setAttribute('aria-invalid', String(message !== ''));
  legend.forEach((li) => li.toggleAttribute('data-error', li.dataset.cronField === field));
}

function update() {
  const text = expr.value;
  saveToUrl(text);
  try {
    current = parseCron(text);
  } catch (error) {
    if (!(error instanceof CronError)) throw error;
    current = null;
    setError(error.message, error.field);
    summary.hidden = fieldsSection.hidden = runsSection.hidden = true;
    return;
  }
  setError('');
  render(current);
}

function render(cron: Cron) {
  summary.hidden = false;
  sentence.textContent = describeCron(cron);
  if (cron.kind === 'reboot') {
    note.hidden = fieldsSection.hidden = runsSection.hidden = true;
    return;
  }
  note.hidden = !usesEitherDayRule(cron.fields);
  if (cron.macro) {
    const expanded = Object.values(cron.fields).map((f) => f.raw).join(' ');
    sentence.textContent += ` ${cron.macro} is short for ${expanded}.`;
  }

  fields.replaceChildren(
    ...Object.values(cron.fields).map((field) => {
      const row = document.createElement('tr');
      const code = document.createElement('code');
      code.textContent = field.raw;
      const cells = [field.def.label, code, describeValues(field)].map((content) => {
        const td = document.createElement('td');
        td.append(content);
        return td;
      });
      row.append(...cells);
      return row;
    }),
  );
  fieldsSection.hidden = false;
  renderRuns();
}

function renderRuns() {
  if (current?.kind !== 'schedule') return;
  const now = new Date();
  const list = nextRuns(current.fields, now, RUN_COUNT);
  runs.replaceChildren(
    ...list.map((date) => {
      const li = document.createElement('li');
      const when = document.createElement('time');
      when.dateTime = date.toISOString();
      when.textContent = formatRun(date, now);
      const relative = document.createElement('span');
      relative.className = 'relative';
      relative.textContent = formatRelative(date, now);
      li.append(when, relative);
      return li;
    }),
  );
  runs.hidden = list.length === 0;
  never.hidden = list.length > 0;
  runsSection.hidden = false;
}

// ---------- sharing via the URL (?expr=) ----------

function saveToUrl(text: string) {
  const url = new URL(location.href);
  if (text.trim() === DEFAULT) url.searchParams.delete('expr');
  else url.searchParams.set('expr', text.trim());
  history.replaceState(null, '', url);
}

// ---------- events ----------

expr.addEventListener('input', update);

document.querySelectorAll<HTMLButtonElement>('[data-cron-example]').forEach((button) =>
  button.addEventListener('click', () => {
    expr.value = button.dataset.cronExample!;
    update();
    expr.focus();
  }),
);

// Keep "in 5 minutes" and the list itself fresh while the page stays open.
setInterval(renderRuns, 30_000);

$('zone').textContent = timeZone();
expr.value = new URLSearchParams(location.search).get('expr') ?? DEFAULT;
update();
