/** /admin/opportunities/signups/?id=... */
import { adminData, shiftCounts, updateSignup } from '../club/store';
import type { Opportunity, Shift, ShiftCount, Signup } from '../club/types';
import { downloadCsv } from './csv';
import { badge, byId, el, filledMeter, rowButton, table } from './dom';
import { formatTimestamp, opportunityStatus, plural, shiftWhen, today, totals } from './format';
import { confirmAction, requireAdmin, say, showNotFound } from './shell';

const membershipLabels: Record<Signup['membership'], string> = { yes: 'Yes', no: 'No', unsure: 'Not sure' };
const statusLabels: Record<Signup['status'], string> = { confirmed: 'Confirmed', waitlist: 'Waitlist', cancelled: 'Cancelled' };
const fullName = (s: Signup) => `${s.firstName} ${s.lastName}`.trim();

let opportunity: Opportunity;
let signups: Signup[] = [];
let counts: Record<string, ShiftCount> = {};

await requireAdmin();
const id = new URLSearchParams(location.search).get('id');
if (await load()) {
  byId('copy-all').addEventListener('click', () => copyEmails(signups, 'this opportunity'));
  byId('download').addEventListener('click', download);
  byId<HTMLAnchorElement>('edit-link').href = `/admin/opportunities/edit/?id=${encodeURIComponent(opportunity!.id)}`;
  draw();
} else {
  showNotFound('Opportunity', '/admin/opportunities/', 'All opportunities');
}

async function load(): Promise<boolean> {
  const [data, latest] = await Promise.all([adminData(), shiftCounts()]);
  const found = data.opportunities.find((o) => o.id === id);
  if (!found) return false;
  opportunity = found;
  signups = data.signups.filter((s) => s.opportunityId === found.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  counts = latest;
  return true;
}

function draw(): void {
  const status = opportunityStatus[opportunity.status];
  const sum = totals(opportunity, counts);
  byId('opportunity').textContent = opportunity.title;
  byId('status').replaceChildren(
    badge(status.label, status.tone),
    filledMeter(sum.needed, sum.open),
    ...(sum.waitlist ? [el('span', {}, `${sum.waitlist} on the waitlist`)] : []));
  byId('shifts').replaceChildren(...opportunity.shifts.map(drawShift));

  // Cancelled sign-ups whose shift was removed later.
  const known = new Set(opportunity.shifts.map((s) => s.id));
  const old = signups.filter((s) => !known.has(s.shiftId));
  if (old.length) byId('shifts').append(el('section', { class: 'adm-card' }, cancelledPart(old, false)));
}

function drawShift(shift: Shift): HTMLElement {
  const here = signups.filter((s) => s.shiftId === shift.id);
  const count = counts[shift.id];
  const confirmed = here.filter((s) => s.status === 'confirmed');
  const waiting = here.filter((s) => s.status === 'waitlist');
  const cancelled = here.filter((s) => s.status === 'cancelled');
  const active = [...confirmed, ...waiting];
  const heading = `shift-${shift.id}`;
  return el('section', { class: 'adm-card', 'aria-labelledby': heading },
    el('div', { class: 'adm-card-head' },
      el('div', {},
        el('h2', { id: heading, tabindex: '-1' }, shift.label || 'Unnamed shift'),
        el('p', { class: 'adm-sub' }, `${shiftWhen(shift)}. ${plural(shift.creditHours, 'hour')} credited.`)),
      el('div', { class: 'adm-card-side' },
        filledMeter(count.needed, count.open),
        confirmed.length > 0 && rowButton('Copy emails', `for ${shift.label}`, () => copyEmails(here, shift.label)))),
    count.open > 0 && waiting.length > 0 &&
      el('p', { class: 'adm-callout' }, `${plural(count.open, 'spot is', 'spots are')} free and ${plural(waiting.length, 'person is', 'people are')} waiting. Confirm the next one below.`),
    active.length
      ? table(`Sign-ups for ${shift.label}`, ['Name', 'Contact', 'Hours go to', 'SSBC member', 'Status', 'Attended', 'Actions'], active.map((s) => signupRow(s, shift)))
      : el('p', { class: 'adm-none' }, 'Nobody has signed up yet.'),
    cancelled.length > 0 && cancelledPart(cancelled, true));
}

function signupRow(s: Signup, shift: Shift): HTMLTableRowElement {
  const name = fullName(s);
  const isWaiting = s.status === 'waitlist';
  const attended = !isWaiting &&
    el('label', { class: 'adm-check' },
      Object.assign(el('input', {
        type: 'checkbox',
        onchange: (e: Event) => change(s, { attended: (e.target as HTMLInputElement).checked }, `Attendance saved for ${name}.`, 'input'),
      }), { checked: s.attended }),
      el('span', {}, 'Attended', el('span', { class: 'visually-hidden' }, `: ${name}`)));
  return el('tr', { 'data-signup': s.id },
    el('th', { scope: 'row' }, name, el('span', { class: 'adm-sub' }, `Signed up ${formatTimestamp(s.createdAt)}`), s.notes && el('span', { class: 'adm-sub' }, `Note: ${s.notes}`)),
    el('td', {},
      el('a', { href: `mailto:${encodeURIComponent(s.email).replace('%40', '@')}` }, s.email),
      s.phone && el('span', { class: 'adm-sub' }, s.phone)),
    el('td', {}, s.skaterName || '-'),
    el('td', {}, membershipLabels[s.membership] ?? '-'),
    el('td', {}, badge(statusLabels[s.status], isWaiting ? 'wait' : 'live')),
    el('td', {}, attended || '-'),
    el('td', {}, el('div', { class: 'adm-acts' },
      isWaiting && rowButton('Confirm', name, () => confirmSignup(s, shift)),
      rowButton('Cancel', name, () => cancel(s, shift)))));
}

function cancelledPart(list: Signup[], canRestore: boolean): HTMLElement {
  return el('details', { class: 'adm-cancelled' },
    el('summary', {}, `Cancelled (${list.length})`),
    el('ul', { class: 'adm-list' }, list.map((s) =>
      el('li', {},
        el('div', { class: 'adm-list-main' }, fullName(s), el('span', { class: 'adm-sub' }, s.email)),
        canRestore ? rowButton('Undo cancel', fullName(s), () => restore(s)) : el('span', { class: 'adm-sub' }, 'Shift was removed')))));
}

async function change(s: Signup, values: Partial<Pick<Signup, 'status' | 'attended'>>, message: string, focus: 'input' | 'button'): Promise<void> {
  let promoted: Signup[];
  try {
    promoted = await updateSignup(s.id, values);
  } catch {
    say('Not saved: this browser did not accept the change.');
    draw();
    return;
  }
  await load();
  draw();
  const row = document.querySelector(`[data-signup="${CSS.escape(s.id)}"]`);
  (row?.querySelector<HTMLElement>(focus) ?? document.getElementById(`shift-${s.shiftId}`))?.focus();
  const moved = promoted.map(fullName).join(', ');
  say(moved ? `${message} From the waitlist, now confirmed: ${moved}. No email is sent in this preview.` : message);
}

async function confirmSignup(s: Signup, shift: Shift): Promise<void> {
  await load(); // someone may have taken the spot in the meantime
  const count = counts[shift.id];
  if (count.open === 0 && !(await confirmAction('This shift is full', `${count.filled} of ${count.needed} spots are filled. Confirm ${fullName(s)} as an extra volunteer?`, 'Confirm anyway', 'Leave on the waitlist'))) return;
  await change(s, { status: 'confirmed' }, `${fullName(s)} is confirmed. No email is sent in this preview.`, 'button');
}

async function cancel(s: Signup, shift: Shift): Promise<void> {
  const yes = await confirmAction('Cancel this sign-up?', `${fullName(s)} loses the ${s.status === 'waitlist' ? 'place on the waitlist' : 'spot'} for "${shift.label}". No email is sent in this preview, so tell them yourself.${s.status === 'confirmed' ? ' The next person on the waitlist gets the spot automatically, except on the day of the shift.' : ''}`, 'Cancel sign-up', 'Keep sign-up');
  if (yes) await change(s, { status: 'cancelled', attended: false }, `The sign-up of ${fullName(s)} is cancelled.`, 'button');
}

async function restore(s: Signup): Promise<void> {
  await load();
  if (signups.some((x) => x.shiftId === s.shiftId && x.email === s.email && x.status !== 'cancelled')) {
    say(`${s.email} has already signed up for this shift again.`);
    return;
  }
  const status = counts[s.shiftId].open > 0 ? 'confirmed' : 'waitlist';
  await change(s, { status }, status === 'confirmed' ? `${fullName(s)} has the spot back.` : `The shift is full, so ${fullName(s)} is on the waitlist.`, 'button');
}

async function copyEmails(list: Signup[], what: string): Promise<void> {
  const emails = [...new Set(list.filter((s) => s.status === 'confirmed').map((s) => s.email))];
  if (!emails.length) return say('There are no confirmed volunteers yet.');
  const text = emails.join(', ');
  try {
    await navigator.clipboard.writeText(text);
    say(`Copied ${plural(emails.length, 'email address', 'email addresses')} of confirmed volunteers for ${what}. Paste them into Bcc, so people do not see each other's address.`);
  } catch {
    // Copying can be blocked by the browser: show the addresses instead.
    const box = el('textarea', { class: 'adm-input', rows: 5, readonly: true, 'aria-label': 'Email addresses' });
    box.value = text;
    const dialog = el('dialog', { class: 'adm-dialog', 'aria-label': 'Email addresses' },
      el('p', {}, 'Copy these addresses and paste them into Bcc.'), box,
      el('div', { class: 'button-row' }, el('button', { type: 'button', class: 'button', onclick: () => dialog.close() }, 'Done')));
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
    box.select();
  }
}

function download(): void {
  if (!signups.length) return say('There are no sign-ups to download yet.');
  const shifts = new Map(opportunity.shifts.map((s) => [s.id, s]));
  downloadCsv(`${opportunity.slug}-sign-ups-${today()}.csv`, [
    ['Shift', 'Date', 'Start', 'End', 'Status', 'First name', 'Last name', 'Email', 'Phone', 'Hours go to', 'SSBC member', 'Notes', 'Attended', 'Hours for this shift', 'Signed up'],
    ...signups.map((s) => {
      const shift = shifts.get(s.shiftId);
      return [
        shift?.label ?? 'Removed shift', shift?.date ?? '', shift?.start ?? '', shift?.end ?? '', statusLabels[s.status],
        s.firstName, s.lastName, s.email, s.phone, s.skaterName, membershipLabels[s.membership] ?? '', s.notes,
        s.attended ? 'Yes' : 'No', shift?.creditHours ?? '', formatTimestamp(s.createdAt),
      ];
    }),
  ]);
  say(`Downloaded ${plural(signups.length, 'sign-up')}, including the waitlist and cancelled ones. The file has personal details: keep it private.`);
}
