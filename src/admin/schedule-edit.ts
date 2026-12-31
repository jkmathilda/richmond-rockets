/** /admin/schedule/ */
import { adminData, newId, saveSchedule } from '../club/store';
import type { Schedule, ScheduleRow } from '../club/types';
import { byId, el, rowButton } from './dom';
import { Form, SaveBar, type Problem } from './form';
import { formatDate, isDate, plural, weekday } from './format';
import { drawSchedule } from './schedule-view';
import { confirmAction, requireAdmin, say } from './shell';

const days = [['tuesday', 'Tuesday'], ['thursday', 'Thursday'], ['sunday', 'Sunday']] as const;
const PRACTICE_WEEKDAYS = [0, 2, 4];
const emptyRow = (): ScheduleRow => ({ group: '', tuesday: '', thursday: '', sunday: '' });

await requireAdmin();
const stored = (await adminData()).schedule;

// While editing, dates and rows carry a key so their fields and messages stay together.
const keyed = <T>(value: T) => ({ key: newId(), value });
const model = {
  season: stored.season,
  notes: stored.notes,
  dates: stored.noRunDates.map(keyed),
  periods: stored.periods.map((p) => ({ id: p.id, name: p.name, rows: p.rows.map(keyed) })),
};

function current(): Schedule {
  return {
    season: model.season.trim(),
    noRunDates: model.dates.map((d) => d.value).filter(Boolean).sort(),
    periods: model.periods.map((p) => ({
      id: p.id,
      name: p.name.trim(),
      rows: p.rows.map(({ value: r }) => ({ group: r.group.trim(), tuesday: r.tuesday.trim(), thursday: r.thursday.trim(), sunday: r.sunday.trim() })),
    })),
    notes: model.notes.trim(),
  };
}
let saved = JSON.stringify(current());

const form = new Form(changed);
const bar = new SaveBar(() => JSON.stringify(current()) !== saved, () => 'All changes saved');

function changed(): void {
  bar.refresh();
  byId('preview').replaceChildren(drawSchedule(current()));
}

function moveItem<T>(list: T[], from: number, by: number): void {
  list.splice(from + by, 0, ...list.splice(from, 1));
}

/** After a redraw: back to the button that was used, or its neighbour when that one is now switched off. */
function refocus(key: string, action: string): void {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>(`[data-of="${key}"]`)];
  (buttons.find((b) => b.dataset.do === action && !b.disabled) ?? buttons.find((b) => !b.disabled))?.focus();
}

/* ---------- Season, notes ---------- */

byId('season').append(form.field('season', 'Season', { value: model.season, set: (v) => (model.season = v), hint: 'For example: Fall/Winter 2026-2027' }));
byId('notes').append(form.field('notes', 'Notes under the table', { type: 'textarea', rows: 4, value: model.notes, set: (v) => (model.notes = v), optional: true }));

/* ---------- Days without practice ---------- */

function dayNote(date: string): string {
  if (!isDate(date)) return '';
  return PRACTICE_WEEKDAYS.includes(weekday(date)) ? formatDate(date, 'long') : `${formatDate(date, 'long')}: there is normally no practice on this weekday.`;
}

function drawDates(): void {
  byId('dates').replaceChildren(...model.dates.map((d, i) => {
    const note = el('p', { class: 'adm-sub', role: 'status' }, dayNote(d.value));
    return el('li', { class: 'adm-date' },
      form.field(`${d.key}:date`, `Day ${i + 1}`, { type: 'date', value: d.value, set: (v) => { d.value = v; note.textContent = dayNote(v); } }),
      note,
      rowButton('Remove', `day ${i + 1}`, () => {
        model.dates = model.dates.filter((x) => x !== d);
        drawDates();
        changed();
        byId('add-date').focus();
      }));
  }));
  byId('no-dates').hidden = model.dates.length > 0;
}

byId('add-date').addEventListener('click', () => {
  const d = keyed('');
  model.dates.push(d);
  drawDates();
  form.focus(`${d.key}:date`);
});

/* ---------- Periods and groups ---------- */

function drawPeriods(): void {
  byId('periods').replaceChildren(...model.periods.map((p, i) => {
    const name = `period ${i + 1}`;
    const act = (label: string, action: string, disabled: boolean, run: () => void) =>
      rowButton(label, name, run, { 'data-of': p.id, 'data-do': action, disabled });
    const shift = (by: -1 | 1, action: string) => () => { moveItem(model.periods, i, by); drawPeriods(); changed(); refocus(p.id, action); say(`Moved to position ${i + by + 1} of ${model.periods.length}.`); };
    return el('li', { class: 'adm-card adm-period' },
      el('fieldset', {},
        el('legend', { class: 'visually-hidden' }, `Period ${i + 1}`),
        el('div', { class: 'adm-block-bar' },
          el('h3', { class: 'adm-block-name' }, `Period ${i + 1}`),
          act('Move up', 'up', i === 0, shift(-1, 'up')),
          act('Move down', 'down', i === model.periods.length - 1, shift(1, 'down')),
          act('Remove', 'remove', model.periods.length === 1, async () => {
            if (!(await confirmAction('Remove this period?', `"${p.name.trim() || name}" and the ${plural(p.rows.length, 'group')} in it will be removed when you save.`, 'Remove', 'Keep it'))) return;
            model.periods = model.periods.filter((x) => x !== p);
            drawPeriods();
            changed();
            byId('add-period').focus();
          })),
        form.field(`${p.id}:name`, 'Name and dates', { value: p.name, set: (v) => (p.name = v), hint: 'For example: Spring Break (March 15-30)' }),
        el('ol', { class: 'adm-rows' }, p.rows.map((row, r) => drawRow(p, row, r))),
        el('button', {
          type: 'button', class: 'adm-add',
          onclick: () => {
            const row = keyed(emptyRow());
            p.rows.push(row);
            drawPeriods();
            changed();
            form.focus(`${row.key}:group`);
          },
        }, '+ Group')));
  }));
}

function drawRow(p: (typeof model.periods)[number], row: { key: string; value: ScheduleRow }, r: number): HTMLElement {
  const v = row.value;
  const name = `group row ${r + 1}`;
  const shift = (by: -1 | 1, action: string) => () => { moveItem(p.rows, r, by); drawPeriods(); changed(); refocus(row.key, action); say(`Moved to position ${r + by + 1} of ${p.rows.length}.`); };
  return el('li', { class: 'adm-block' }, el('fieldset', {},
    el('legend', { class: 'visually-hidden' }, `Group row ${r + 1}`),
    el('div', { class: 'adm-block-bar' },
      el('span', { class: 'adm-block-name', 'aria-hidden': 'true' }, `Group row ${r + 1}`),
      rowButton('Move up', name, shift(-1, 'up'), { 'data-of': row.key, 'data-do': 'up', disabled: r === 0 }),
      rowButton('Move down', name, shift(1, 'down'), { 'data-of': row.key, 'data-do': 'down', disabled: r === p.rows.length - 1 }),
      rowButton('Remove', name, async () => {
        if (Object.values(v).some((x) => x.trim()) && !(await confirmAction('Remove this group?', `"${v.group.trim() || name}" and its times will be removed when you save.`, 'Remove', 'Keep it'))) return;
        p.rows = p.rows.filter((x) => x !== row);
        drawPeriods();
        changed();
        const next = p.rows[Math.min(r, p.rows.length - 1)];
        if (next) refocus(next.key, 'remove');
        else form.focus(`${p.id}:name`);
      }, { 'data-of': row.key, 'data-do': 'remove' })),
    form.field(`${row.key}:group`, 'Group', { value: v.group, set: (x) => (v.group = x) }),
    el('div', { class: 'adm-days' }, days.map(([day, label]) =>
      form.field(`${row.key}:${day}`, label, { type: 'textarea', rows: 4, value: v[day], set: (x) => (v[day] = x) })))));
}

byId('add-period').addEventListener('click', () => {
  // Most periods have the same groups, so start from the names in the last one.
  const groups = model.periods[model.periods.length - 1]?.rows.map((r) => ({ ...emptyRow(), group: r.value.group })) ?? [];
  const period = { id: newId(), name: '', rows: (groups.length ? groups : [emptyRow()]).map(keyed) };
  model.periods.push(period);
  drawPeriods();
  changed();
  form.focus(`${period.id}:name`);
  say('Period added with the same groups. Fill in the times.');
});

/* ---------- Saving ---------- */

function problems(): Problem[] {
  const out: Problem[] = [];
  const need = (ok: unknown, key: string, message: string) => { if (!ok) out.push({ key, message }); };
  need(model.season.trim(), 'season', 'Add the season.');
  const seen = new Set<string>();
  for (const d of model.dates) {
    need(isDate(d.value), `${d.key}:date`, 'Choose a date, or remove this line.');
    need(!d.value || !seen.has(d.value), `${d.key}:date`, 'This date is already in the list.');
    seen.add(d.value);
  }
  for (const p of model.periods) {
    need(p.name.trim(), `${p.id}:name`, 'Add a name for this period.');
    need(p.rows.length, `${p.id}:name`, 'Add at least one group to this period.');
    for (const r of p.rows) need(r.value.group.trim(), `${r.key}:group`, 'Add the group name.');
  }
  return out;
}

bar.actions([{
  label: 'Save schedule', kind: 'primary',
  run: async () => {
    const next = current();
    if (await bar.save(form, problems(), () => saveSchedule(next), 'Schedule saved. Open the Practice Schedule or Programs page in this browser to see it.')) {
      saved = JSON.stringify(next);
      bar.refresh();
    }
  },
}]);

byId('adm-main').append(bar.node);
drawDates();
drawPeriods();
changed();
