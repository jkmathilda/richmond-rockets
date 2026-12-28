/** /admin/: the login screen, then the overview. */
import { adminData, adminSignIn, currentAdmin, shiftCounts } from '../club/store';
import { badge, byId, el, filledMeter, rowLink } from './dom';
import { addDays, formatDate, formatTimestamp, plural, shiftWhen, today } from './format';
import { reveal } from './shell';

const WEEKS_AHEAD = 6;

const admin = await currentAdmin();
byId('login').hidden = admin !== null;
byId('dashboard').hidden = admin === null;
if (admin !== null) await showDashboard();
else document.title = document.title.replace(/^Overview/, 'Log in');
reveal(admin);

byId<HTMLInputElement>('login-show').addEventListener('change', (e) => {
  byId<HTMLInputElement>('login-password').type = (e.target as HTMLInputElement).checked ? 'text' : 'password';
});

byId('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const password = byId<HTMLInputElement>('login-password');
  const error = byId('login-error');
  error.textContent = '';
  if (!(await adminSignIn(byId<HTMLInputElement>('login-email').value, password.value))) {
    error.textContent = 'The email or password is not right. Please try again.';
    password.value = '';
    password.focus();
    return;
  }
  // Back to the page that asked for the login, if it was one of ours.
  const next = new URLSearchParams(location.search).get('next') ?? '';
  location.replace(/^\/admin\/([a-z]+\/)*(\?(id|copy)=[\w-]+)?$/.test(next) ? next : '/admin/');
});

function fill(id: string, items: HTMLElement[], empty: string): void {
  byId(id).replaceChildren(items.length ? el('ul', { class: 'adm-list' }, items) : el('p', { class: 'adm-none' }, empty));
}

async function showDashboard(): Promise<void> {
  const [data, counts] = await Promise.all([adminData(), shiftCounts()]);
  const from = today();
  const until = addDays(from, WEEKS_AHEAD * 7);
  const signupsHref = (id: string) => `/admin/opportunities/signups/?id=${encodeURIComponent(id)}`;

  const shifts = data.opportunities
    .filter((o) => o.status === 'published')
    .flatMap((o) => o.shifts.map((shift) => ({ o, shift, count: counts[shift.id] })))
    .filter((x) => x.count);
  const soon = shifts
    .filter((x) => x.count.open > 0 && x.shift.date >= from && x.shift.date <= until)
    .sort((a, b) => `${a.shift.date}${a.shift.start}`.localeCompare(`${b.shift.date}${b.shift.start}`));
  const flexible = shifts.filter((x) => x.count.open > 0 && !x.shift.date);
  const spots = (list: typeof shifts) => list.reduce((n, x) => n + x.count.open, 0);

  byId('to-fill-total').textContent = soon.length
    ? `${plural(spots(soon), 'spot')} still to fill by ${formatDate(until)}.`
    : '';
  const row = ({ o, shift, count }: (typeof shifts)[number]) =>
    el('li', {},
      el('div', { class: 'adm-list-main' },
        el('a', { href: signupsHref(o.id) }, o.title),
        el('span', { class: 'adm-sub' }, `${shift.label}: ${shiftWhen(shift)}`)),
      el('div', { class: 'adm-list-side' }, el('strong', {}, `${count.open} needed`), filledMeter(count.needed, count.open)));
  fill('to-fill', [...soon, ...flexible].map(row), `Every shift in the next ${WEEKS_AHEAD} weeks is filled.`);

  // A waitlist with a free spot needs someone to act; one on a full shift is just information.
  const waiting = shifts.filter((x) => x.count.waitlist > 0);
  byId('waiting-card').hidden = waiting.length === 0;
  fill('waiting', waiting.map(({ o, shift, count }) =>
    el('li', {},
      el('div', { class: 'adm-list-main' },
        el('a', { href: signupsHref(o.id) }, o.title),
        el('span', { class: 'adm-sub' }, `${shift.label}: ${shiftWhen(shift)}`)),
      el('div', { class: 'adm-list-side' },
        el('strong', {}, `${count.waitlist} waiting`),
        el('span', { class: 'adm-sub' }, count.open ? `${plural(count.open, 'free spot')} to offer` : 'Shift is full')))), '');

  const newSkaters = data.intakes.filter((x) => x.status === 'waiting').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  fill('intake', newSkaters.slice(0, 5).map((x) =>
    el('li', {},
      el('div', { class: 'adm-list-main' }, el('a', { href: '/admin/intake/' }, `${x.firstName} ${x.lastName}`)),
      el('span', { class: 'adm-sub' }, `Since ${formatTimestamp(x.createdAt)}`))), 'Nobody is waiting.');
  if (newSkaters.length > 5) byId('intake').append(el('p', {}, el('a', { href: '/admin/intake/' }, `See all ${newSkaters.length}`)));

  const recent = data.signups
    .filter((s) => s.status !== 'cancelled')
    .map((s, i) => ({ s, i }))
    .sort((a, b) => b.s.createdAt.localeCompare(a.s.createdAt) || b.i - a.i)
    .slice(0, 6);
  fill('recent', recent.map(({ s }) => {
    const o = data.opportunities.find((x) => x.id === s.opportunityId);
    const shift = o?.shifts.find((x) => x.id === s.shiftId);
    return el('li', {},
      el('div', { class: 'adm-list-main' },
        o ? el('a', { href: signupsHref(o.id) }, `${s.firstName} ${s.lastName}`) : `${s.firstName} ${s.lastName}`,
        el('span', { class: 'adm-sub' }, [o?.title, shift?.label].filter(Boolean).join(', '))),
      el('div', { class: 'adm-list-side' },
        s.status === 'waitlist' && badge('Waitlist', 'wait'),
        el('span', { class: 'adm-sub' }, formatTimestamp(s.createdAt))));
  }), 'No sign-ups yet.');

  const drafts = [
    ...data.newsletters.filter((n) => n.status === 'draft').map((n) => ({ title: n.title, kind: 'Newsletter', href: `/admin/newsletters/edit/?id=${encodeURIComponent(n.id)}` })),
    ...data.opportunities.filter((o) => o.status === 'draft').map((o) => ({ title: o.title, kind: 'Volunteer opportunity', href: `/admin/opportunities/edit/?id=${encodeURIComponent(o.id)}` })),
  ];
  fill('drafts', drafts.map((d) =>
    el('li', {},
      el('div', { class: 'adm-list-main' }, el('a', { href: d.href }, d.title), el('span', { class: 'adm-sub' }, d.kind)),
      rowLink('Continue', d.title, d.href))), 'No drafts.');
}
