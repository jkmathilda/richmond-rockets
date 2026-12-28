/** /admin/opportunities/ */
import { adminData, saveOpportunity, shiftCounts } from '../club/store';
import { categoryLabels, type Opportunity, type PublishStatus } from '../club/types';
import { badge, byId, el, filledMeter, rowButton, rowLink, table } from './dom';
import { formatDate, opportunityStatus, plural, today, totals } from './format';
import { confirmAction, requireAdmin, say } from './shell';

type Filter = 'all' | PublishStatus;
let filter: Filter = 'all';
let shown: { list: Opportunity[]; counts: Awaited<ReturnType<typeof shiftCounts>> };

await requireAdmin();
await refresh();

async function refresh(): Promise<void> {
  const [data, counts] = await Promise.all([adminData(), shiftCounts()]);
  shown = { list: data.opportunities, counts };
  draw();
}

/** "Tue, Jan 12, 2027 and 2 more" from today on; the last date if all are past. */
function dates(o: Opportunity): string {
  const all = o.shifts.map((s) => s.date).filter(Boolean).sort();
  if (!all.length) return 'Flexible';
  const coming = [...new Set(all.filter((d) => d >= today()))];
  if (!coming.length) return `Past: ${formatDate(all[all.length - 1])}`;
  return formatDate(coming[0]) + (coming.length > 1 ? ` and ${coming.length - 1} more` : '');
}

function draw(): void {
  const filters: [Filter, string][] = [['all', 'All'], ['published', 'Open'], ['draft', 'Drafts'], ['closed', 'Closed']];
  byId('filters').replaceChildren(...filters.map(([value, label]) => {
    const n = value === 'all' ? shown.list.length : shown.list.filter((o) => o.status === value).length;
    return el('button', {
      type: 'button', class: 'adm-filter', 'data-filter': value, 'aria-pressed': String(filter === value),
      onclick: () => {
        filter = value;
        draw();
        document.querySelector<HTMLElement>(`[data-filter="${value}"]`)?.focus();
      },
    }, `${label} (${n})`);
  }));

  const list = shown.list.filter((o) => filter === 'all' || o.status === filter);
  byId('list').replaceChildren(list.length
    ? table('Volunteer opportunities', ['Opportunity', 'Next date', 'Volunteers', 'Status', 'Actions'], list.map(row))
    : el('p', { class: 'adm-none' }, 'Nothing here.'));
}

function row(o: Opportunity): HTMLTableRowElement {
  const id = encodeURIComponent(o.id);
  const sum = totals(o, shown.counts);
  const status = opportunityStatus[o.status];
  return el('tr', { 'data-id': o.id },
    el('th', { scope: 'row' },
      el('a', { href: `/admin/opportunities/edit/?id=${id}` }, o.title),
      el('span', { class: 'adm-sub' }, `${categoryLabels[o.category]}, ${plural(o.shifts.length, 'shift')}`)),
    el('td', {}, dates(o)),
    el('td', {}, filledMeter(sum.needed, sum.open), sum.waitlist > 0 && el('span', { class: 'adm-sub' }, `${sum.waitlist} on the waitlist`)),
    el('td', {}, badge(status.label, status.tone)),
    el('td', {}, el('div', { class: 'adm-acts' },
      rowLink('Sign-ups', `for ${o.title}`, `/admin/opportunities/signups/?id=${id}`),
      rowLink('Edit', o.title, `/admin/opportunities/edit/?id=${id}`),
      rowLink('Duplicate', o.title, `/admin/opportunities/edit/?copy=${id}`),
      o.status === 'published' && rowButton('Close', o.title, () => setStatus(o, 'closed')),
      o.status === 'closed' && rowButton('Reopen', o.title, () => setStatus(o, 'published')))));
}

async function setStatus(o: Opportunity, status: PublishStatus): Promise<void> {
  if (status === 'closed' && !(await confirmAction('Close sign-up?', `Nobody can sign up for "${o.title}" until you reopen it. The people already signed up keep their spots.`, 'Close sign-up', 'Keep it open'))) return;
  try {
    await saveOpportunity({ ...o, status });
  } catch (error) {
    say(error instanceof Error ? error.message : 'Not saved.');
    return;
  }
  await refresh();
  say(status === 'closed' ? `Sign-up for "${o.title}" is closed.` : `"${o.title}" is open for sign-up again.`);
  (document.querySelector<HTMLElement>(`tr[data-id="${CSS.escape(o.id)}"] a`) ?? document.querySelector<HTMLElement>(`[data-filter="${filter}"]`))?.focus();
}
