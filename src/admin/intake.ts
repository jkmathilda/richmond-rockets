/** /admin/intake/ : the trial waitlist, from the Skater Intake Form. */
import { adminData, removeIntake, setIntakeStatus } from '../club/store';
import { intakeStatuses, skatingLevels, type Intake, type IntakeStatus } from '../club/types';
import { downloadCsv } from './csv';
import { byId, el, rowButton, table } from './dom';
import { formatTimestamp, plural, today } from './format';
import { confirmAction, requireAdmin, say } from './shell';

const statuses = Object.entries(intakeStatuses) as [IntakeStatus, string][];
const fullName = (x: Intake) => `${x.firstName} ${x.lastName}`;
let filter: IntakeStatus | 'all' = 'waiting';
let intakes: Intake[] = [];

await requireAdmin();
byId('download').addEventListener('click', download);
await refresh();

async function refresh(): Promise<void> {
  intakes = (await adminData()).intakes.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  draw();
}

function age(birthDate: string): number {
  const now = today();
  return Number(now.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (now.slice(5) < birthDate.slice(5) ? 1 : 0);
}

function focusFilter(): void {
  document.querySelector<HTMLElement>(`[data-filter="${filter}"]`)?.focus();
}

function draw(): void {
  drawFilters();
  const list = intakes.filter((x) => filter === 'all' || x.status === filter);
  byId('list').replaceChildren(list.length
    ? table('New skaters', ['Skater', 'Skating now', 'Shoe size', 'Contact', 'Status', 'Actions'], list.map(row))
    : el('p', { class: 'adm-none' }, 'Nobody here.'));
}

function drawFilters(): void {
  const filters: [typeof filter, string][] = [...statuses, ['all', 'All']];
  byId('filters').replaceChildren(...filters.map(([value, label]) => {
    const n = value === 'all' ? intakes.length : intakes.filter((x) => x.status === value).length;
    return el('button', {
      type: 'button', class: 'adm-filter', 'data-filter': value, 'aria-pressed': String(filter === value),
      onclick: () => {
        filter = value;
        draw();
        focusFilter();
      },
    }, `${label} (${n})`);
  }));
}

function row(x: Intake): HTMLTableRowElement {
  const name = fullName(x);
  const select = el('select', {
    class: 'adm-input', 'aria-label': `Status of ${name}`,
    onchange: (e: Event) => change(x, e.target as HTMLSelectElement),
  }, statuses.map(([value, label]) => el('option', { value, selected: value === x.status }, label)));
  return el('tr', {},
    el('th', { scope: 'row' }, name,
      el('span', { class: 'adm-sub' }, `Age ${age(x.birthDate)}, born ${x.birthDate}`),
      el('span', { class: 'adm-sub' }, `Sent ${formatTimestamp(x.createdAt)}`),
      x.notes && el('span', { class: 'adm-sub' }, `Note: ${x.notes}`)),
    el('td', {}, skatingLevels[x.skating] ?? '-'),
    el('td', {}, x.shoeSize || '-'),
    el('td', {}, x.contactName,
      el('span', { class: 'adm-sub' }, el('a', { href: `mailto:${encodeURIComponent(x.email).replace('%40', '@')}` }, x.email)),
      el('span', { class: 'adm-sub' }, x.phone)),
    el('td', {}, select),
    el('td', {}, el('div', { class: 'adm-acts' }, rowButton('Delete', name, () => remove(x)))));
}

/**
 * The row stays where it is until a filter is chosen: with the keyboard, each arrow key can
 * change the status, so the list must not move away in the middle of it.
 */
async function change(x: Intake, select: HTMLSelectElement): Promise<void> {
  const status = select.value as IntakeStatus;
  try {
    await setIntakeStatus(x.id, status);
  } catch {
    say('Not saved: this browser did not accept the change.');
    select.value = x.status;
    return;
  }
  x.status = status;
  drawFilters();
  say(`${fullName(x)}: ${intakeStatuses[status]}. No email is sent, so contact them yourself.`);
}

async function remove(x: Intake): Promise<void> {
  if (!(await confirmAction('Delete these details?', `The form for ${fullName(x)} is deleted for good. This cannot be undone.`, 'Delete', 'Keep'))) return;
  try {
    await removeIntake(x.id);
  } catch {
    say('Not deleted: this browser did not accept the change.');
    return;
  }
  await refresh();
  focusFilter();
  say(`The form for ${fullName(x)} is deleted.`);
}

function download(): void {
  if (!intakes.length) return say('There are no forms to download yet.');
  downloadCsv(`new-skaters-${today()}.csv`, [
    ['Status', 'First name', 'Last name', 'Date of birth', 'Shoe size', 'Skating now', 'Contact', 'Email', 'Phone', 'Notes', 'Sent'],
    ...intakes.map((x) => [
      intakeStatuses[x.status], x.firstName, x.lastName, x.birthDate, x.shoeSize, skatingLevels[x.skating] ?? '',
      x.contactName, x.email, x.phone, x.notes, formatTimestamp(x.createdAt),
    ]),
  ]);
  say(`Downloaded ${plural(intakes.length, 'form')}. The file has children's personal details: keep it private.`);
}
