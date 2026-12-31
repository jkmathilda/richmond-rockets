/** Draws the practice schedule as tables, with the public site's table style. */
import type { Schedule } from '../club/types';
import { el } from './dom';
import { formatDate } from './format';
import { paragraphs } from './newsletter-view';

export function drawSchedule(s: Schedule, heading: 'h2' | 'h3' = 'h3'): HTMLElement {
  const off = [...s.noRunDates].filter(Boolean).sort();
  return el('div', { class: 'entry-content rr-schedule adm-schedule' },
    el(heading, {}, s.season.trim() || 'Season'),
    off.length > 0 && el('p', { class: 'rr-schedule-off' }, el('strong', {}, 'No practice: '), off.map((d) => formatDate(d)).join('; ')),
    s.periods.map((p) =>
      el('table', {},
        el('caption', {}, p.name.trim() || 'Period'),
        el('thead', {}, el('tr', {}, ['Group', 'Tuesday', 'Thursday', 'Sunday'].map((h) => el('th', { scope: 'col' }, h)))),
        el('tbody', {}, p.rows.map((r) =>
          el('tr', {},
            el('th', { scope: 'row' }, r.group),
            [r.tuesday, r.thursday, r.sunday].map((cell) => el('td', {}, cell.trim() || 'No practice'))))))),
    paragraphs(s.notes));
}
