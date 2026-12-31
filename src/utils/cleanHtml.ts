/**
 * Tidies HTML imported from WordPress so every post and page gets its look from
 * src/styles/content.css instead of from formatting typed into each post.
 * EntryContent.astro runs it at build time; the JSON in src/data/ is not changed.
 *
 * Removed: inline styles (fonts, sizes, colours, alignment, widths, spacing),
 * presentational attributes (align, bgcolor, table/cell widths...), <font>,
 * <style> blocks, tags left with nothing to say, and blank spacer paragraphs.
 *
 * Kept, as a class styled in content.css, where the formatting means something:
 *   red text                   -> .rr-alert      ("No Run Dates ...")
 *   bold / italic / underline  -> .rr-bold, .rr-italic, .rr-underline
 *   not bold, inside bold      -> .rr-normal
 *   indented paragraph         -> .rr-indent
 *   list item without a bullet -> .rr-no-marker
 *   box with a border + fill   -> .rr-callout
 *   coloured table cell        -> .rr-cell-head (white text) or .rr-cell-soft
 * CSS custom properties (--w and --h of gallery photos) stay inline.
 *
 * With { article: true } (posts and standalone pages, which own the whole page):
 *   - headings are renumbered to start at <h2> without gaps, whatever the author picked;
 *   - a paragraph that is all bold and also coloured or enlarged becomes a heading;
 *   - pictures big enough to fill the column get .rr-img-full.
 *
 * For screen readers and keyboards (nothing here changes the look):
 *   - pictures, picture links and frames without a name get one (imageAlt.ts);
 *   - a first table row of labels becomes real heading cells;
 *   - each table sits in a .rr-table box that can be scrolled with the keyboard.
 *
 * No text, image or embed is ever dropped, nor any link that has something in it.
 */
import { frameTitle, imageAlt } from './imageAlt';

interface Tag {
  type: 'open' | 'close';
  name: string;
  /** Attribute name -> value (null when it has none). Values stay HTML-escaped. */
  attrs: Map<string, string | null>;
  selfClosing: boolean;
  raw: string;
  changed: boolean;
  /** The matching open/close tag. */
  partner?: Tag;
}
/** Text, comments and <script> blocks: passed through as they are. */
interface Text {
  type: 'text';
  raw: string;
}
type Token = Tag | Text;

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const INLINE = new Set(['a', 'abbr', 'b', 'br', 'cite', 'code', 'em', 'font', 'i', 's', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u']);
const HEADING = /^h[1-6]$/;
/** A picture at least this wide (px) is shown across the whole column. */
export const FULL_IMAGE_MIN = 450;

const TAG = /<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script\s*>|<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const ATTR = /([^\s=>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

function parse(html: string): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  for (const m of html.matchAll(TAG)) {
    if (m.index > last) tokens.push({ type: 'text', raw: html.slice(last, m.index) });
    last = m.index + m[0].length;
    if (!m[2]) {
      tokens.push({ type: 'text', raw: m[0] });
      continue;
    }
    const attrs: Tag['attrs'] = new Map();
    for (const a of m[3].matchAll(ATTR)) {
      const value = a[2] ?? a[3]?.replaceAll('"', '&quot;') ?? a[4] ?? null;
      if (!attrs.has(a[1].toLowerCase())) attrs.set(a[1].toLowerCase(), value);
    }
    tokens.push({
      type: m[1] ? 'close' : 'open',
      name: m[2].toLowerCase(),
      attrs,
      selfClosing: /\/\s*$/.test(m[3]),
      raw: m[0],
      changed: false,
    });
  }
  if (last < html.length) tokens.push({ type: 'text', raw: html.slice(last) });
  return tokens;
}

/** Links each closing tag to its opening tag. Old posts have stray closers, so a miss is ignored. */
function pair(tokens: Token[]) {
  const stack: Tag[] = [];
  for (const t of tokens) {
    if (t.type === 'text' || VOID.has(t.name)) continue;
    if (t.type === 'open') {
      stack.push(t);
      continue;
    }
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].name === t.name) {
        stack[i].partner = t;
        t.partner = stack[i];
        stack.length = i;
        break;
      }
      // A stray closer inside a table cell must not close something outside it.
      if (/^(td|th|table)$/.test(stack[i].name) && !/^(td|th|tr|tbody|thead|table)$/.test(t.name)) break;
    }
  }
}

function print(t: Token): string {
  if (t.type === 'text' || !t.changed) return t.raw;
  if (t.type === 'close') return `</${t.name}>`;
  const attrs = [...t.attrs].map(([k, v]) => (v === null ? ` ${k}` : ` ${k}="${v}"`)).join('');
  return `<${t.name}${attrs}${t.selfClosing ? ' /' : ''}>`;
}

function rename(t: Tag, name: string) {
  for (const tag of [t, t.partner]) {
    if (tag) {
      tag.name = name;
      tag.changed = true;
    }
  }
}

function setAttr(t: Tag, name: string, value: string | null) {
  if (value === null) t.attrs.delete(name);
  else t.attrs.set(name, value);
  t.changed = true;
}

function addClass(t: Tag, name: string) {
  const old = t.attrs.get('class');
  setAttr(t, 'class', old ? `${old} ${name}` : name);
}

function parseColor(value: string): [number, number, number] | null {
  const named: Record<string, string> = { red: '#ff0000', white: '#ffffff', black: '#000000' };
  const v = named[value] ?? value;
  const hex = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
  }
  const rgb = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}

const isRed = (c: number[] | null) => c !== null && c[0] >= 180 && c[1] <= 80 && c[2] <= 80;
const isWhite = (c: number[] | null) => c !== null && Math.min(...c) >= 240;
/** Has a hue, i.e. is not black, grey or white. */
const isColourful = (c: number[] | null) => c !== null && Math.max(...c) - Math.min(...c) > 60;

function toPx(size: string): number {
  const m = size.match(/^([\d.]+)(px|pt)$/);
  return m ? Number(m[1]) * (m[2] === 'pt' ? 4 / 3 : 1) : 0;
}

const TABLE_ATTRS = ['align', 'valign', 'bgcolor', 'border', 'cellspacing', 'cellpadding', 'width', 'height'];

/** Strips formatting from one tag, leaving classes for the parts that carry meaning. */
function unstyle(t: Tag, insideBold: boolean, standsOut: Set<Tag>) {
  const style = t.attrs.get('style');
  const css = new Map<string, string>();
  const kept: string[] = [];
  for (const declaration of (style ?? '').split(';')) {
    const at = declaration.indexOf(':');
    if (at < 0) continue;
    const name = declaration.slice(0, at).trim().toLowerCase();
    if (name.startsWith('--')) kept.push(declaration.trim());
    else css.set(name, declaration.slice(at + 1).replace('!important', '').trim().toLowerCase());
  }
  if (t.name === 'font' && t.attrs.get('color')) css.set('color', t.attrs.get('color')!.toLowerCase());
  if (t.attrs.get('bgcolor')) css.set('background-color', t.attrs.get('bgcolor')!.toLowerCase());
  if (style !== undefined) setAttr(t, 'style', kept.length ? kept.join(';') : null);

  if (t.attrs.has('align')) setAttr(t, 'align', null);
  if (/^(table|tr|td|th|thead|tbody|col|colgroup)$/.test(t.name)) {
    for (const name of TABLE_ATTRS) if (t.attrs.has(name)) setAttr(t, name, null);
  }
  if (css.size === 0) return;

  const color = parseColor(css.get('color') ?? '');
  const fill = parseColor(css.get('background-color') ?? css.get('background') ?? '');
  const weight = css.get('font-weight') ?? '';
  const cell = t.name === 'td' || t.name === 'th';

  if (cell && fill && !isWhite(fill)) addClass(t, isWhite(color) ? 'rr-cell-head' : 'rr-cell-soft');
  else if (fill && css.has('border')) addClass(t, 'rr-callout');
  if (isRed(color)) addClass(t, 'rr-alert');
  if (/^(bold|bolder|[6-9]00)$/.test(weight)) addClass(t, 'rr-bold');
  else if (insideBold && /^(normal|[1-4]00)$/.test(weight)) addClass(t, 'rr-normal');
  if (css.get('font-style') === 'italic' && !(fill && css.has('border'))) addClass(t, 'rr-italic');
  if (/underline/.test(css.get('text-decoration') ?? '')) addClass(t, 'rr-underline');
  if (t.name === 'p' && parseFloat(css.get('padding-left') ?? css.get('margin-left') ?? '0') > 0) addClass(t, 'rr-indent');
  if (t.name === 'li' && css.get('list-style-type') === 'none') addClass(t, 'rr-no-marker');
  if ((isColourful(color) && !isRed(color)) || toPx(css.get('font-size') ?? '') >= 20) standsOut.add(t);
}

const isBlank = (text: string) => /^(?:\s|&nbsp;|&#160;|&#xa0;)*$/i.test(text);
const isOpen = (t: Token | undefined): t is Tag => t?.type === 'open';

/** The tokens between an opening tag and its closing tag. */
function inner(tokens: Token[], start: number): Token[] {
  const end = tokens.indexOf((tokens[start] as Tag).partner!, start);
  return tokens.slice(start + 1, end);
}

/** Removes blank spacer blocks and tags that no longer do anything. */
function prune(tokens: Token[]): Token[] {
  const drop = new Set<Token>();
  tokens.forEach((t, i) => {
    if (t.type === 'text') return;
    if (t.type === 'close') {
      // A stray </p> would be drawn as an empty paragraph.
      if (t.name === 'p' && !t.partner) drop.add(t);
      return;
    }
    if (!t.partner) return;
    if ((t.name === 'span' && t.attrs.size === 0) || t.name === 'font') {
      // Turn <font> that carries meaning into <span>; drop the tag otherwise.
      if (t.name === 'font' && t.attrs.has('class')) {
        for (const name of ['color', 'size', 'face']) t.attrs.delete(name);
        rename(t, 'span');
      } else {
        drop.add(t).add(t.partner);
      }
      return;
    }
    if (t.attrs.has('id')) return;
    const block = t.name === 'p' || t.name === 'li' || HEADING.test(t.name);
    const text = /^(strong|b|em|i|u|span|a)$/.test(t.name) && !t.attrs.has('class') && !t.attrs.has('name');
    if (!block && !text && t.name !== 'div') return;
    const content = inner(tokens, i);
    const empty = content.every((c) => (c.type === 'text' ? isBlank(c.raw) : c.name === 'br'));
    if (!empty) return;
    if (text) {
      drop.add(t).add(t.partner); // keep its space or line break
    } else if (block || content.length > 0 || t.attrs.size === 0) {
      drop.add(t).add(t.partner);
      for (const c of content) drop.add(c);
    }
  });
  if (drop.size === 0) return tokens;
  return prune(tokens.filter((t) => !drop.has(t)));
}

/** Some posts were pasted from email with a <div> per paragraph: make those real paragraphs. */
function divsToParagraphs(tokens: Token[]) {
  tokens.forEach((t, i) => {
    if (!isOpen(t) || t.name !== 'div' || !t.partner) return;
    if ([...t.attrs.keys()].some((k) => k !== 'class')) return;
    if (!/^(x_elementToProof)?$/.test(t.attrs.get('class') ?? '')) return;
    const content = inner(tokens, i);
    if (content.every((c) => (c.type === 'text' ? isBlank(c.raw) : false))) return;
    if (content.every((c) => c.type === 'text' || INLINE.has(c.name))) rename(t, 'p');
  });
}

/** Drops line breaks at the very start or end of a paragraph, heading or cell. */
function trimBreaks(tokens: Token[]): Token[] {
  const block = (t: Token | undefined) => t !== undefined && t.type !== 'text' && /^(p|li|td|th|h[1-6])$/.test(t.name);
  const drop = new Set<Token>();
  const scan = (list: Token[], edge: 'open' | 'close') => {
    let atEdge = false;
    for (const t of list) {
      if (t.type === 'text') atEdge &&= isBlank(t.raw);
      else if (block(t)) atEdge = t.type === edge;
      else if (t.name === 'br' && atEdge) drop.add(t);
      else atEdge &&= INLINE.has(t.name) && t.name !== 'br' && t.type === edge;
    }
  };
  scan(tokens, 'open');
  scan([...tokens].reverse(), 'close');
  return tokens.filter((t) => !drop.has(t));
}

/** <p><span style="color: purple"><b>Title</b></span></p> was meant as a heading. */
function promoteHeadings(tokens: Token[], standsOut: Set<Tag>) {
  tokens.forEach((t, i) => {
    if (!isOpen(t) || t.name !== 'p' || !t.partner) return;
    const content = inner(tokens, i);
    if (!content.some((c) => isOpen(c) && standsOut.has(c)) && !standsOut.has(t)) return;
    let bold = /\brr-bold\b/.test(t.attrs.get('class') ?? '') ? 1 : 0;
    for (const c of content) {
      if (c.type === 'text') {
        if (bold === 0 && !isBlank(c.raw)) return;
      } else if (c.name === 'b' || c.name === 'strong') bold += c.type === 'open' ? 1 : -1;
      else if (!INLINE.has(c.name) || c.name === 'br') return;
    }
    rename(t, 'h4');
  });
}

/** Renumbers headings to h2, h3, h4... in the order of the levels used (one deeper inside tabs). */
function normaliseHeadings(tokens: Token[]) {
  const groups: Record<'page' | 'tab', Tag[]> = { page: [], tab: [] };
  let tabEnd: Tag | undefined;
  for (const t of tokens) {
    if (t.type === 'text') continue;
    if (t === tabEnd) tabEnd = undefined;
    if (t.type !== 'open') continue;
    const classes = t.attrs.get('class') ?? '';
    if (!tabEnd && /\btabcontent\b/.test(classes)) tabEnd = t.partner;
    if (HEADING.test(t.name) && !/\btabtitle\b/.test(classes)) groups[tabEnd ? 'tab' : 'page'].push(t);
  }
  for (const [group, top] of [['page', 2], ['tab', 3]] as const) {
    const levels = [...new Set(groups[group].map((t) => t.name))].sort();
    for (const t of groups[group]) rename(t, `h${Math.min(6, top + levels.indexOf(t.name))}`);
  }
}

/** Pictures large enough to fill the column do so; the rest keep their own size. */
function markImages(tokens: Token[]) {
  const galleries: Tag[] = [];
  for (const t of tokens) {
    if (t.type === 'text') continue;
    if (t.type === 'close') {
      if (galleries.at(-1) === t.partner && t.partner) galleries.pop();
      continue;
    }
    if (/\b(rr-gallery|wp-block-gallery|wpls-logo-showcase)\b/.test(t.attrs.get('class') ?? '')) galleries.push(t);
    if (t.name !== 'img' || galleries.length > 0) continue;
    if (Number(t.attrs.get('width') ?? 0) < FULL_IMAGE_MIN) continue;
    addClass(t, 'rr-img-full');
    if (t.attrs.has('srcset')) setAttr(t, 'sizes', '(max-width: 784px) 100vw, 720px');
  }
}

/** The words between an opening tag and its closing tag, still HTML-escaped. */
function textOf(tokens: Token[], t: Tag): string {
  const words = inner(tokens, tokens.indexOf(t)).map((c) => (c.type === 'text' && !/^<(!--|script)/i.test(c.raw) ? c.raw : ' '));
  return words.join('').replace(/(\s|&nbsp;)+/g, ' ').trim();
}

const toAttr = (text: string) => text.replaceAll('"', '&quot;');

/** Describes pictures and frames, and names the links that hold nothing but an undescribed picture. */
function nameMedia(tokens: Token[]) {
  const unnamed: { link: Tag; caption: string }[] = [];
  tokens.forEach((t, i) => {
    if (!isOpen(t)) return;
    if (t.name === 'iframe' && !t.attrs.get('title')) setAttr(t, 'title', frameTitle(t.attrs.get('src') ?? ''));
    if (t.name === 'img') {
      if (!t.attrs.get('alt')) setAttr(t, 'alt', toAttr(imageAlt(t.attrs.get('src') ?? '') ?? ''));
      // Points at the caption next to it, which is read out anyway.
      if (!t.attrs.get('alt') && t.attrs.has('aria-describedby')) setAttr(t, 'aria-describedby', null);
    }
    if (t.name !== 'a' || !t.partner || t.attrs.get('aria-label') || t.attrs.get('title')) return;
    const images = inner(tokens, i).filter((c): c is Tag => isOpen(c) && c.name === 'img');
    if (images.length === 0 || textOf(tokens, t)) return;
    if (images.some((img) => img.attrs.get('alt') || imageAlt(img.attrs.get('src') ?? ''))) return;
    const isBox = (c: Token): c is Tag =>
      isOpen(c) && (c.name === 'figure' || /\bwp-caption\b(?!-)/.test(c.attrs.get('class') ?? ''));
    const box = tokens.slice(0, i).findLast((c): c is Tag => isBox(c) && tokens.indexOf(c.partner!) > i);
    const caption =
      box &&
      inner(tokens, tokens.indexOf(box)).find(
        (c): c is Tag => isOpen(c) && (c.name === 'figcaption' || /\bwp-caption-text\b/.test(c.attrs.get('class') ?? '')),
      );
    unnamed.push({ link: t, caption: caption?.partner ? textOf(tokens, caption) : '' });
  });

  const photos = unnamed.filter(({ link, caption }) => !caption && isImageFile(link));
  for (const { link, caption } of unnamed) {
    const number = photos.length > 1 ? ` ${photos.findIndex((p) => p.link === link) + 1}` : '';
    const name = !isImageFile(link)
      ? caption || (link.attrs.get('href') ?? '').replace(/^https?:\/\/(www\.)?|\/$/g, '')
      : caption
        ? `View photo larger: ${caption}`
        : `View photo${number} larger`;
    setAttr(link, 'aria-label', toAttr(name));
  }
}

const isImageFile = (link: Tag) => /\.(jpe?g|png|gif|webp)$/i.test(link.attrs.get('href') ?? '');

/** Gives tables heading cells and a box that scrolls, named after the heading above or the column labels. */
function wrapTables(tokens: Token[]): Token[] {
  const before = new Map<Token, Token>();
  const after = new Map<Token, Token>();
  let heading = '';
  let tableEnd: Tag | undefined;
  tokens.forEach((t, i) => {
    if (t === tableEnd) tableEnd = undefined;
    if (!isOpen(t) || !t.partner || tableEnd) return;
    if (HEADING.test(t.name)) heading = textOf(tokens, t) || heading;
    if (t.name !== 'table') return;
    tableEnd = t.partner;
    const content = inner(tokens, i);
    const row = content.find((c): c is Tag => isOpen(c) && c.name === 'tr' && c.partner !== undefined);
    if (!row) return;
    const cells = inner(tokens, tokens.indexOf(row)).filter((c): c is Tag => isOpen(c) && /^t[dh]$/.test(c.name));
    if (!content.some((c) => isOpen(c) && c.name === 'th')) {
      addClass(row, 'rr-head-row');
      for (const cell of cells) {
        if (!cell.partner || !textOf(tokens, cell)) continue;
        rename(cell, 'th');
        setAttr(cell, 'scope', 'col');
      }
    }
    const labels = cells.map((cell) => (cell.partner ? textOf(tokens, cell) : '')).filter(Boolean);
    const name = toAttr(`Table: ${heading || labels.join(', ')}`);
    before.set(t, { type: 'text', raw: `<div class="rr-table" role="region" aria-label="${name}" tabindex="0">` });
    after.set(t.partner, { type: 'text', raw: '</div>' });
  });
  return tokens.flatMap((t) => [before.get(t), t, after.get(t)].filter((x) => x !== undefined));
}

export function cleanHtml(html: string, { article = false } = {}): string {
  let tokens = parse(html.replace(/<style\b[\s\S]*?<\/style\s*>/gi, ''));
  pair(tokens);

  const standsOut = new Set<Tag>();
  const bold: Tag[] = [];
  for (const t of tokens) {
    if (t.type === 'text') continue;
    if (t.type === 'close') {
      if (t.partner && bold.at(-1) === t.partner) bold.pop();
      continue;
    }
    unstyle(t, bold.length > 0, standsOut);
    if ((t.name === 'b' || t.name === 'strong') && t.partner) bold.push(t);
  }

  // Must run before spans are unwrapped: it looks at which ones were coloured or large.
  if (article) promoteHeadings(tokens, standsOut);
  divsToParagraphs(tokens);
  tokens = trimBreaks(prune(tokens));
  if (article) {
    normaliseHeadings(tokens);
    markImages(tokens);
  }
  nameMedia(tokens);
  tokens = wrapTables(tokens);
  return tokens.map(print).join('');
}
