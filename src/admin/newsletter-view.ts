/** Draws a newsletter from its blocks, with the same classes as the public news pages. */
import type { Newsletter, NewsletterBlock } from '../club/types';
import { el } from './dom';
import { formatDate } from './format';

/** As in src/utils/cleanHtml.ts. */
const FULL_IMAGE_MIN = 450;

/** Accepts https:// addresses and paths on this site; returns null for anything else. */
export function safeImageUrl(src: string): string | null {
  const text = src.trim();
  // The URL parser drops tabs and line breaks and reads "\" as "/", so refuse them outright.
  if (!text || /[\u0000-\u001f\u007f\\]/.test(text)) return null;
  try {
    if (text.startsWith('/')) {
      const url = new URL(text, location.origin);
      return url.origin === location.origin && !text.startsWith('//') ? url.pathname + url.search : null;
    }
    const url = new URL(text);
    return url.protocol === 'https:' && /^https:\/\//i.test(text) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** Blank lines start a new paragraph; single line breaks are kept. */
export function paragraphs(text: string): HTMLParagraphElement[] {
  return text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).map((part) => {
    const p = el('p');
    part.split('\n').forEach((line, i) => p.append(...(i ? [el('br'), line] : [line])));
    return p;
  });
}

function drawBlock(block: NewsletterBlock): HTMLElement[] {
  switch (block.type) {
    case 'heading':
      return block.text.trim() ? [el('h2', {}, block.text)] : [];
    case 'paragraph':
      return paragraphs(block.text);
    case 'list': {
      const items = block.items.filter((i) => i.trim());
      return items.length ? [el('ul', {}, items.map((i) => el('li', {}, i)))] : [];
    }
    case 'quote':
      return block.text.trim() ? [el('blockquote', {}, paragraphs(block.text))] : [];
    case 'image': {
      const src = safeImageUrl(block.src);
      if (!src) return [el('p', { class: 'notice' }, block.src.trim() ? 'This picture address cannot be used.' : 'Picture: add its address.')];
      const figure = el('figure', {});
      const img = el('img', { alt: block.alt });
      img.addEventListener('error', () => figure.replaceChildren(el('p', { class: 'notice' }, 'The picture did not load. Check its address.')));
      // Same rule as the news posts: large pictures fill the column, small ones keep their size.
      img.addEventListener('load', () => img.classList.toggle('rr-img-full', img.naturalWidth >= FULL_IMAGE_MIN));
      img.src = src;
      figure.append(img);
      if (block.caption.trim()) figure.append(el('figcaption', {}, block.caption));
      return [figure];
    }
  }
}

export function drawNewsletter(n: Newsletter): HTMLElement {
  const body = n.blocks.flatMap(drawBlock);
  return el('article', { class: 'adm-paper' },
    el('header', { class: 'page-header' },
      el('div', { class: 'container container--narrow' },
        el('span', { class: 'stripe-mark', 'aria-hidden': 'true' }),
        el('div', { class: 'page-header-meta' }, el('p', { class: 'meta' }, formatDate(n.date, 'long') || 'Date')),
        el('h2', { class: 'page-title' }, n.title.trim() || 'Title'))),
    el('div', { class: 'container container--narrow content-main' },
      el('div', { class: 'entry-content entry-content--article' }, body.length ? body : el('p', { class: 'adm-none' }, 'The newsletter text appears here as you write.'))));
}
