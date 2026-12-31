/** /admin/newsletters/edit/ (new) and /admin/newsletters/edit/?id=... */
import { adminData, newId, saveNewsletter, slugify } from '../club/store';
import type { Newsletter, NewsletterBlock, PublishStatus } from '../club/types';
import { badge, byId, el, rowButton } from './dom';
import { Form, SaveBar, slugProblem, type Problem } from './form';
import { freeSlug, isDate, newsletterStatus, plural, today } from './format';
import { drawNewsletter, safeImageUrl } from './newsletter-view';
import { confirmAction, requireAdmin, say, showNotFound } from './shell';

type BlockType = NewsletterBlock['type'];

const blockNames: Record<BlockType, string> = {
  heading: 'Heading', paragraph: 'Text', list: 'List', quote: 'Quote', image: 'Picture',
};

const emptyBlock = (type: BlockType): NewsletterBlock =>
  type === 'image' ? { type, src: '', alt: '', caption: '' } : type === 'list' ? { type, items: [] } : { type, text: '' };

/** What is stored: no stray spaces or empty list lines. */
const tidyBlock = (b: NewsletterBlock): NewsletterBlock =>
  b.type === 'image' ? { ...b, src: b.src.trim(), alt: b.alt.trim(), caption: b.caption.trim() }
  : b.type === 'list' ? { ...b, items: b.items.map((i) => i.trim()).filter(Boolean) }
  : { ...b, text: b.text.trim() };

const isEmpty = (b: NewsletterBlock) =>
  b.type === 'image' ? !(b.src || b.alt || b.caption).trim() : b.type === 'list' ? !b.items.some((i) => i.trim()) : !b.text.trim();

await requireAdmin();
const id = new URLSearchParams(location.search).get('id');
const all = (await adminData()).newsletters;
const existing = id ? all.find((n) => n.id === id) : undefined;
if (id && !existing) showNotFound('Newsletter', '/admin/newsletters/', 'All newsletters');
else edit(existing);

function edit(stored?: Newsletter): void {
  const item: Newsletter = stored ?? { id: newId(), slug: '', title: '', date: today(), excerpt: '', blocks: [], status: 'draft' };
  // Blocks have no id of their own; the editor gives each one a key.
  let blocks = item.blocks.map((block) => ({ key: newId(), block }));
  let isNew = !stored;
  let slugFollowsTitle = isNew;
  const taken = all.filter((n) => n.id !== item.id).map((n) => n.slug);

  const current = (): Newsletter => ({
    ...item, title: item.title.trim(), slug: item.slug.trim(), excerpt: item.excerpt.trim(), blocks: blocks.map((b) => tidyBlock(b.block)),
  });
  let saved = JSON.stringify(current());

  const form = new Form(changed);
  const bar = new SaveBar(() => JSON.stringify(current()) !== saved, () => (isNew ? 'Not saved yet' : 'All changes saved'));

  /* ---------- Preview ---------- */

  let timer: number | undefined;
  function drawPreview(): void {
    byId('preview').replaceChildren(drawNewsletter(current()));
  }
  function changed(): void {
    bar.refresh();
    window.clearTimeout(timer);
    timer = window.setTimeout(drawPreview, 250);
  }

  const dialog = byId<HTMLDialogElement>('full-preview');
  byId('open-preview').addEventListener('click', () => {
    byId('full-preview-body').replaceChildren(drawNewsletter(current()));
    dialog.showModal();
  });
  byId('close-preview').addEventListener('click', () => dialog.close());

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
      form.field('date', 'Date', { type: 'date', value: item.date, set: (v) => (item.date = v) }),
      form.field('slug', 'Web address', {
        value: item.slug,
        set: (v) => { item.slug = v; slugFollowsTitle = false; },
        hint: 'Filled in from the title. Avoid changing it after publishing.',
      })),
    form.field('excerpt', 'Short summary', {
      type: 'textarea', rows: 2, value: item.excerpt, set: (v) => (item.excerpt = v),
      hint: 'One or two sentences for the news list.',
    }));

  /* ---------- Blocks ---------- */

  const list = byId('blocks');

  function blockFields(key: string, b: NewsletterBlock): HTMLElement[] {
    if (b.type === 'image') {
      return [
        form.field(`${key}:src`, 'Picture address', {
          value: b.src, set: (v) => (b.src = v),
          hint: 'Starts with https:// or, for a picture already on this site, with / (for example /logo/share.png).',
        }),
        form.field(`${key}:alt`, 'Picture description', { value: b.alt, set: (v) => (b.alt = v), hint: 'Say in a few words what the picture shows. It is read out to people who cannot see it.' }),
        form.field(`${key}:caption`, 'Caption', { value: b.caption, set: (v) => (b.caption = v), optional: true }),
      ];
    }
    if (b.type === 'list') {
      return [form.field(`${key}:text`, 'List items, one on each line', {
        type: 'textarea', rows: 4, value: b.items.join('\n'), set: (v) => (b.items = v.split('\n')),
      })];
    }
    const labels = { heading: 'Heading', paragraph: 'Text', quote: 'Quote' };
    return [form.field(`${key}:text`, labels[b.type], {
      type: b.type === 'heading' ? 'text' : 'textarea', rows: b.type === 'paragraph' ? 5 : 3, value: b.text, set: (v) => (b.text = v),
      hint: b.type === 'paragraph' ? 'Leave a blank line to start a new paragraph.' : undefined,
    })];
  }

  function drawBlocks(): void {
    list.replaceChildren(...blocks.map(({ key, block }, i) => {
      const name = `${blockNames[block.type]}, part ${i + 1} of ${blocks.length}`;
      return el('li', { class: 'adm-block', 'data-key': key },
        el('fieldset', {},
          el('legend', { class: 'visually-hidden' }, name),
          el('div', { class: 'adm-block-bar' },
            el('span', { class: 'adm-block-name', 'aria-hidden': 'true' }, `${i + 1}. ${blockNames[block.type]}`),
            rowButton('Move up', name, () => move(key, -1), { 'data-do': 'up', disabled: i === 0 }),
            rowButton('Move down', name, () => move(key, 1), { 'data-do': 'down', disabled: i === blocks.length - 1 }),
            rowButton('Delete', name, () => remove(key), { 'data-do': 'delete' })),
          blockFields(key, block)));
    }));
    byId('no-blocks').hidden = blocks.length > 0;
  }

  function move(key: string, by: -1 | 1): void {
    const from = blocks.findIndex((b) => b.key === key);
    const [moved] = blocks.splice(from, 1);
    blocks.splice(from + by, 0, moved);
    drawBlocks();
    changed();
    const card = list.querySelector(`[data-key="${key}"]`);
    const same = card?.querySelector<HTMLButtonElement>(`[data-do="${by < 0 ? 'up' : 'down'}"]`);
    const other = card?.querySelector<HTMLButtonElement>(`[data-do="${by < 0 ? 'down' : 'up'}"]`);
    (same?.disabled ? other : same)?.focus();
    say(`Moved to position ${from + by + 1} of ${blocks.length}.`);
  }

  async function remove(key: string): Promise<void> {
    const at = blocks.findIndex((b) => b.key === key);
    const { block } = blocks[at];
    if (!isEmpty(block) && !(await confirmAction('Delete this part?', `The ${blockNames[block.type].toLowerCase()} and what is written in it will be removed.`, 'Delete', 'Keep it'))) return;
    blocks.splice(at, 1);
    drawBlocks();
    changed();
    const next = blocks[Math.min(at, blocks.length - 1)];
    const target = next ? list.querySelector<HTMLElement>(`[data-key="${next.key}"] [data-do="delete"]`) : byId('add-block').querySelector<HTMLElement>('button');
    target?.focus();
  }

  byId('add-block').append(...(Object.keys(blockNames) as BlockType[]).map((type) =>
    el('button', {
      type: 'button', class: 'adm-add',
      onclick: () => {
        const key = newId();
        blocks.push({ key, block: emptyBlock(type) });
        drawBlocks();
        changed();
        form.focus(`${key}:${type === 'image' ? 'src' : 'text'}`);
      },
    }, `+ ${blockNames[type]}`)));

  /* ---------- Saving ---------- */

  function problems(n: Newsletter, publishing: boolean): Problem[] {
    const out: Problem[] = [];
    const need = (ok: unknown, key: string, message: string) => { if (!ok) out.push({ key, message }); };
    need(n.title, 'title', 'Add a title.');
    if (n.title) out.push(...slugProblem(n.slug));
    need(isDate(n.date), 'date', 'Choose a date.');
    if (publishing) {
      need(n.excerpt, 'excerpt', 'Add a short summary before publishing.');
      need(n.blocks.length, 'blocks', 'Add at least one part before publishing.');
    }
    n.blocks.forEach((b, i) => {
      const { key } = blocks[i];
      if (b.type === 'image') {
        if (b.src || publishing) need(safeImageUrl(b.src), `${key}:src`, b.src ? 'Use an address that starts with https://, or a path on this site that starts with /.' : 'Add the picture address, or delete this part.');
        if (publishing) need(b.alt, `${key}:alt`, 'Describe the picture in a few words.');
      } else if (publishing) {
        need(!isEmpty(b), `${key}:text`, 'Write something here, or delete this part.');
      }
    });
    return out;
  }

  async function save(status: PublishStatus, done: string): Promise<void> {
    const next = { ...current(), status };
    const ok = await bar.save(form, problems(next, status === 'published'), () => saveNewsletter(next), done);
    if (!ok) return;
    item.status = status;
    if (isNew) history.replaceState(null, '', `?id=${encodeURIComponent(item.id)}`);
    isNew = false;
    slugFollowsTitle = false;
    saved = JSON.stringify(current());
    drawStatus();
  }

  function drawStatus(): void {
    const status = newsletterStatus[item.status];
    byId('page-title').textContent = isNew ? 'New newsletter' : 'Edit newsletter';
    byId('status').replaceChildren(badge(isNew ? 'New' : status.label, status.tone));
    bar.actions(item.status === 'published'
      ? [
          {
            label: 'Move back to draft', kind: 'quiet',
            run: async () => {
              if (await confirmAction('Move back to draft?', 'The newsletter will no longer be on the public site until you publish it again.', 'Move to draft', 'Keep it published')) {
                await save('draft', 'Moved back to draft.');
              }
            },
          },
          { label: 'Save changes', kind: 'primary', run: () => save('published', 'Changes saved.') },
        ]
      : [
          { label: 'Save draft', kind: 'quiet', run: () => save('draft', 'Draft saved.') },
          { label: 'Publish', kind: 'primary', run: () => save('published', `Published with ${plural(blocks.length, 'part')}. In this preview the public news page does not change.`) },
        ]);
    bar.refresh();
  }

  byId('adm-main').append(bar.node);
  drawBlocks();
  drawStatus();
  drawPreview();
}
