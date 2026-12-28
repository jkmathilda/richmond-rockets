/**
 * Small helpers to build page parts in the browser. Text always goes in as text
 * (never as HTML), so nothing typed into a form can become markup or script.
 */
type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | null | undefined | ((e: any) => void)>;

/** el('button', { class: 'button', type: 'button', onclick: save }, 'Save') */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: (Child | Child[])[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (typeof value === 'function') node.addEventListener(name.replace(/^on/, ''), value);
    else node.setAttribute(name, value === true ? '' : String(value));
  }
  for (const child of children.flat()) if (child) node.append(child);
  return node;
}

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node as T;
}

/** A small text button for table rows and cards. `context` completes the name for screen readers. */
export function rowButton(label: string, context: string, onclick: () => void, props: Props = {}): HTMLButtonElement {
  return el('button', { type: 'button', class: 'adm-act', onclick, ...props }, label, hiddenText(` ${context}`));
}

export function rowLink(label: string, context: string, href: string): HTMLAnchorElement {
  return el('a', { class: 'adm-act', href }, label, hiddenText(` ${context}`));
}

export function hiddenText(text: string): HTMLElement {
  return el('span', { class: 'visually-hidden' }, text);
}

export function badge(text: string, tone: string): HTMLElement {
  return el('span', { class: `adm-badge adm-badge--${tone}` }, text);
}

/** "3 of 8 filled" with a small bar. */
export function filledMeter(needed: number, open: number): HTMLElement {
  const filled = needed - open;
  const bar = el('span', { class: 'adm-meter', 'aria-hidden': 'true' }, el('span'));
  (bar.firstChild as HTMLElement).style.width = `${needed ? Math.round((filled / needed) * 100) : 0}%`;
  return el('span', { class: open ? 'adm-filled' : 'adm-filled is-full' }, `${filled} of ${needed} filled`, bar);
}

/**
 * A table that turns into cards on phones. The roles are written out because the
 * phone layout changes `display`, which would otherwise hide the table from screen readers.
 */
export function table(caption: string, headings: string[], rows: HTMLTableRowElement[]): HTMLTableElement {
  for (const row of rows) {
    row.setAttribute('role', 'row');
    [...row.cells].forEach((cell, i) => {
      cell.setAttribute('role', cell.tagName === 'TH' ? 'rowheader' : 'cell');
      cell.dataset.label = headings[i];
    });
  }
  return el('table', { class: 'adm-table', role: 'table' },
    el('caption', { class: 'visually-hidden' }, caption),
    el('thead', { role: 'rowgroup' },
      el('tr', { role: 'row' }, headings.map((h) => el('th', { scope: 'col', role: 'columnheader' }, h)))),
    el('tbody', { role: 'rowgroup' }, rows));
}
