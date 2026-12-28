/** /admin/opportunities/edit/ (new), ?id=... (edit) and ?copy=... (a new one filled in from another) */
import { adminData, newId, saveOpportunity, shiftCounts, slugify } from '../club/store';
import { categoryLabels, type Opportunity, type OpportunityCategory, type PublishStatus, type Shift } from '../club/types';
import { badge, byId, el, rowButton } from './dom';
import { Form, SaveBar, slugProblem, type Problem } from './form';
import { formatDate, freeSlug, hoursBetween, isDate, opportunityStatus, plural, today } from './format';
import { confirmAction, requireAdmin, showNotFound } from './shell';

const emptyShift = (): Shift => ({ id: newId(), label: '', date: '', start: '', end: '', needed: 1, creditHours: 0 });
const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

await requireAdmin();
const query = new URLSearchParams(location.search);
const wanted = query.get('id') ?? query.get('copy');
const [data, counts] = await Promise.all([adminData(), shiftCounts()]);
const all = data.opportunities;
const source = wanted ? all.find((o) => o.id === wanted) : undefined;
if (wanted && !source) showNotFound('Opportunity', '/admin/opportunities/', 'All opportunities');
else if (source && !query.has('id')) {
  // Nothing is stored until the copy is saved.
  byId('copy-note').hidden = false;
  edit({ ...source, id: newId(), title: `${source.title} (copy)`, slug: '', status: 'draft', shifts: source.shifts.map((s) => ({ ...s, id: newId() })) }, true);
} else {
  edit(source ?? { id: newId(), slug: '', title: '', category: 'practice', summary: '', description: '', location: 'Richmond Olympic Oval', requirements: [], shifts: [emptyShift()], status: 'draft' }, !source);
}

function edit(item: Opportunity, isNew: boolean): void {
  let slugFollowsTitle = isNew;
  const taken = all.filter((o) => o.id !== item.id).map((o) => o.slug);
  if (isNew) item.slug = freeSlug(slugify(item.title), taken);
  let requirements = item.requirements.join('\n');
  /** New shifts whose hours still follow the start and end time. */
  const autoHours = new Set(isNew && !source ? item.shifts.map((s) => s.id) : []);

  const current = (): Opportunity => ({
    ...item,
    title: item.title.trim(), slug: item.slug.trim(), summary: item.summary.trim(), description: item.description.trim(), location: item.location.trim(),
    requirements: lines(requirements),
    shifts: item.shifts.map((s) => ({ ...s, label: s.label.trim() })),
  });
  let saved = JSON.stringify(current());

  const form = new Form(() => bar.refresh());
  // A copy counts as unsaved from the start.
  const bar = new SaveBar(() => (isNew && !!source) || JSON.stringify(current()) !== saved, () => (isNew ? 'Not saved yet' : 'All changes saved'));

  /** People with a spot or on the waitlist; such a shift cannot be removed. */
  const signedUp = (shiftId: string) => (counts[shiftId] ? counts[shiftId].filled + counts[shiftId].waitlist : 0);

  /* ---------- Details ---------- */

  byId('details').append(
    form.field('title', 'Title', {
      value: item.title,
      set: (v) => {
        item.title = v;
        if (slugFollowsTitle) form.setValue('slug', (item.slug = freeSlug(slugify(v), taken)));
      },
    }),
    el('div', { class: 'adm-cols' },
      form.field('category', 'Type of work', {
        type: 'select', options: Object.entries(categoryLabels), value: item.category, set: (v) => (item.category = v as OpportunityCategory),
      }),
      form.field('location', 'Place', { value: item.location, set: (v) => (item.location = v) })),
    form.field('summary', 'Short summary', {
      value: item.summary, set: (v) => (item.summary = v), hint: 'One sentence for the list of volunteer work.',
    }),
    form.field('description', 'Description', {
      type: 'textarea', rows: 6, value: item.description, set: (v) => (item.description = v),
      hint: 'What volunteers do, when to arrive, what to bring. Leave a blank line to start a new paragraph.',
    }),
    form.field('requirements', 'Requirements, one on each line', {
      type: 'textarea', rows: 3, value: requirements, set: (v) => (requirements = v), optional: true, hint: 'For example: Minimum age 16',
    }),
    form.field('slug', 'Web address', {
      value: item.slug,
      set: (v) => { item.slug = v; slugFollowsTitle = false; },
      hint: 'Filled in from the title. Links people have saved stop working if you change it.',
    }));

  /* ---------- Shifts ---------- */

  const list = byId('shifts');

  function drawShifts(): void {
    list.replaceChildren(...item.shifts.map((s, i) => {
      const name = `shift ${i + 1}`;
      const people = signedUp(s.id);
      const reason = people ? `${plural(people, 'person has', 'people have')} signed up, so this shift cannot be removed.` : item.shifts.length === 1 ? 'At least one shift is needed.' : '';
      return el('li', { class: 'adm-block', 'data-key': s.id },
        el('fieldset', {},
          el('legend', { class: 'visually-hidden' }, `Shift ${i + 1}`),
          el('div', { class: 'adm-block-bar' },
            el('span', { class: 'adm-block-name', 'aria-hidden': 'true' }, `Shift ${i + 1}`),
            rowButton('Duplicate', name, () => addShift({ ...s, id: newId() }, i + 1)),
            rowButton('Remove', name, () => removeShift(s), { disabled: !!reason })),
          reason && el('p', { class: 'adm-hint' }, reason),
          el('div', { class: 'adm-shift' },
            form.field(`${s.id}:label`, 'Name', { value: s.label, set: (v) => (s.label = v), hint: 'For example: Morning, or Tuesday practice', class: 'adm-wide' }),
            form.field(`${s.id}:date`, 'Date', { type: 'date', value: s.date, set: (v) => (s.date = v) }),
            form.field(`${s.id}:start`, 'Start', { type: 'time', value: s.start, set: (v) => { s.start = v; followTimes(s); } }),
            form.field(`${s.id}:end`, 'End', { type: 'time', value: s.end, set: (v) => { s.end = v; followTimes(s); } }),
            form.field(`${s.id}:needed`, 'Volunteers needed', { type: 'number', min: 1, step: 1, value: s.needed, set: (v) => (s.needed = v === '' ? NaN : Number(v)) }),
            form.field(`${s.id}:hours`, 'Hours credited', {
              type: 'number', min: 0, step: 0.25, value: s.creditHours,
              set: (v) => { s.creditHours = v === '' ? NaN : Number(v); autoHours.delete(s.id); },
            }))));
    }));
  }

  function followTimes(s: Shift): void {
    const hours = hoursBetween(s.start, s.end);
    if (hours === null || !autoHours.has(s.id)) return;
    s.creditHours = hours;
    form.setValue(`${s.id}:hours`, hours);
  }

  function addShift(shift: Shift, at: number): void {
    item.shifts.splice(at, 0, shift);
    drawShifts();
    bar.refresh();
    form.focus(`${shift.id}:label`);
  }

  async function removeShift(s: Shift): Promise<void> {
    if (s.label.trim() && !(await confirmAction('Remove this shift?', `"${s.label.trim()}" will be removed when you save.`, 'Remove', 'Keep it'))) return;
    item.shifts = item.shifts.filter((x) => x !== s);
    drawShifts();
    bar.refresh();
    byId('add-shift').focus();
  }

  byId('add-shift').addEventListener('click', () => {
    const shift = emptyShift();
    autoHours.add(shift.id);
    addShift(shift, item.shifts.length);
  });

  /* ---------- Saving ---------- */

  function problems(o: Opportunity, publishing: boolean): Problem[] {
    const out: Problem[] = [];
    const need = (ok: unknown, key: string, message: string) => { if (!ok) out.push({ key, message }); };
    need(o.title, 'title', 'Add a title.');
    if (o.title) out.push(...slugProblem(o.slug));
    if (publishing) {
      need(o.location, 'location', 'Add a place, or write "To be confirmed".');
      need(o.summary, 'summary', 'Add a short summary before publishing.');
      need(o.description, 'description', 'Describe the work before publishing.');
    }
    for (const s of o.shifts) {
      if (publishing) need(s.label, `${s.id}:label`, 'Give this shift a name.');
      need(!s.date || isDate(s.date), `${s.id}:date`, 'Choose a date or leave it empty.');
      need(!s.end || s.start, `${s.id}:start`, 'Add a start time too.');
      need(!s.end || !s.start || s.end > s.start, `${s.id}:end`, 'The end must be later than the start.');
      need(Number.isInteger(s.needed) && s.needed >= 1 && s.needed <= 500, `${s.id}:needed`, 'Enter a whole number, 1 or more.');
      need(Number.isFinite(s.creditHours) && s.creditHours >= 0 && s.creditHours <= 200, `${s.id}:hours`, 'Enter hours from 0 to 200.');
    }
    return out;
  }

  /** Things that are allowed but probably not meant. */
  function doubts(o: Opportunity): string[] {
    const out: string[] = [];
    for (const s of o.shifts) {
      const filled = counts[s.id]?.filled ?? 0;
      if (s.date && s.date < today()) out.push(`"${s.label}" is in the past (${formatDate(s.date)}).`);
      if (s.needed < filled) out.push(`"${s.label}" needs ${s.needed}, but ${filled} are already confirmed. Nobody is removed automatically.`);
    }
    return out;
  }

  async function save(status: PublishStatus, done: string): Promise<void> {
    const next = { ...current(), status };
    const found = problems(next, status !== 'draft');
    if (!found.length && !form.unfinished().length && status === 'published') {
      const open = doubts(next);
      if (open.length && !(await confirmAction('Please check', open.join(' '), 'Save anyway', 'Go back'))) return;
    }
    if (!(await bar.save(form, found, () => saveOpportunity(next), done))) return;
    item.status = status;
    if (isNew) history.replaceState(null, '', `?id=${encodeURIComponent(item.id)}`);
    isNew = false;
    slugFollowsTitle = false;
    saved = JSON.stringify(current());
    byId('copy-note').hidden = true;
    drawStatus();
  }

  function drawStatus(): void {
    const status = opportunityStatus[item.status];
    byId('page-title').textContent = isNew ? 'New volunteer opportunity' : 'Edit volunteer opportunity';
    byId('status').replaceChildren(
      badge(isNew ? 'New' : status.label, status.tone),
      ...(isNew ? [] : [el('a', { href: `/admin/opportunities/signups/?id=${encodeURIComponent(item.id)}` }, 'Sign-ups')]),
      ...(item.status === 'draft' ? [] : [el('a', { href: `/volunteering/sign-up/?${new URLSearchParams({ o: item.slug.trim() })}` }, 'Public page')]));

    const toDraft = {
      label: 'Move back to draft', kind: 'quiet' as const,
      run: async () => {
        if (await confirmAction('Move back to draft?', 'It will no longer be on the public volunteer page until you publish it again.', 'Move to draft', 'Keep it')) await save('draft', 'Moved back to draft.');
      },
    };
    // With people signed up, hiding the page would confuse them: closing is the way to stop sign-up.
    const canHide = !item.shifts.some((s) => signedUp(s.id));
    if (item.status === 'draft') {
      bar.actions([
        { label: 'Save draft', kind: 'quiet', run: () => save('draft', 'Draft saved.') },
        { label: 'Publish', kind: 'primary', run: () => save('published', 'Published. Volunteers can sign up now (in this preview, only in this browser).') },
      ]);
    } else if (item.status === 'published') {
      bar.actions([
        ...(canHide ? [toDraft] : []),
        {
          label: 'Close sign-up', kind: 'quiet',
          run: async () => {
            if (await confirmAction('Close sign-up?', 'Nobody can sign up until you reopen it. The people already signed up keep their spots. Your changes on this page are saved too.', 'Close sign-up', 'Keep it open')) await save('closed', 'Sign-up is closed.');
          },
        },
        { label: 'Save changes', kind: 'primary', run: () => save('published', 'Changes saved.') },
      ]);
    } else {
      bar.actions([
        { label: 'Reopen sign-up', kind: 'quiet', run: () => save('published', 'Open for sign-up again.') },
        { label: 'Save changes', kind: 'primary', run: () => save('closed', 'Changes saved.') },
      ]);
    }
    bar.refresh();
  }

  byId('adm-main').append(bar.node);
  drawShifts();
  drawStatus();
}
