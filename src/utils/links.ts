/**
 * Build-time link checking for hand-written links to existing content.
 * Every function here throws (failing `npm run build`) when the target does not
 * exist, so a typo in a path is caught before the site is published.
 *
 *   findEntry('/practices/')            -> the imported page/post/product/volunteer opportunity, or undefined
 *   legacyHref('/practices/')           -> '/practices/'           (throws if no such imported page or post)
 *   assetHref('/docs/RRSSC - Privacy Policy.pdf')
 *                                       -> '/docs/RRSSC%20-%20Privacy%20Policy.pdf' (throws if not in public/)
 *   checkedHref(href)                   -> href, after checking any internal link (section pages and their
 *                                          #anchors, imported content, list pages, files in public/);
 *                                          external links pass through
 */
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pages, posts, products, volunteerOpps, categories, normalisePath, plainText } from './content';
import type { Page, Post } from './content';
import { getSection, getItem, sectionPaths } from '../data/outline';

export type EntryKind = 'page' | 'post' | 'product' | 'volunteer-opportunity';

export interface FoundEntry {
  kind: EntryKind;
  path: string;
  /** Plain-text title. */
  title: string;
  page?: Page;
  post?: Post;
}

/** Imported pages whose address now belongs to a section page (their html can still be embedded). */
const claimed = (path: string) => sectionPaths.has(path);

/** Finds imported content by its path ('/practices/', '/2026/11/some-title/'). */
export function findEntry(path: string): FoundEntry | undefined {
  const p = normalisePath(path);
  const post = posts.find((x) => x.path === p);
  if (post) return { kind: 'post', path: p, title: plainText(post.title), post };
  const page = pages.find((x) => x.path === p);
  if (page) return { kind: 'page', path: p, title: plainText(page.title), page };
  const product = products.find((x) => x.path === p);
  if (product) return { kind: 'product', path: p, title: plainText(product.name) };
  const opp = volunteerOpps.find((x) => x.path === p);
  if (opp) return { kind: 'volunteer-opportunity', path: p, title: plainText(opp.title) };
  return undefined;
}

/** Like findEntry, but throws if the path does not exist. */
export function requireEntry(path: string, usedBy = 'link'): FoundEntry {
  const found = findEntry(path);
  if (!found) {
    throw new Error(`${usedBy}: "${path}" is not an imported page, post, product or volunteer opportunity`);
  }
  return found;
}

/**
 * Address of an imported page or post, checked. An imported page whose address
 * is now a section page (/competitions/, /contact-us/) links to that section page.
 */
export function legacyHref(path: string): string {
  return requireEntry(path, 'legacyHref').path;
}

/** Address of a file in public/ (PDFs, images), checked and URL-encoded. */
export function assetHref(path: string): string {
  const decoded = decodeURI(path);
  const file = join(process.cwd(), 'public', decoded);
  if (!existsSync(file) || !statSync(file).isFile()) {
    throw new Error(`assetHref: "${decoded}" does not exist in public/`);
  }
  return encodeURI(decoded);
}

/** Pages built by their own files in src/pages/ (not from the JSON data). */
const listRoutes = new Set(['/', '/news/', '/store/', '/shop/', '/cart/', '/checkout/', '/my-account/']);

/**
 * Checks any link and returns it unchanged (files in public/ come back URL-encoded).
 * External links (http:, https:, mailto:, tel:) are not checked.
 */
export function checkedHref(href: string): string {
  if (/^(https?:|mailto:|tel:)/i.test(href)) return href;
  if (!href.startsWith('/')) throw new Error(`checkedHref: "${href}" must start with "/" or be a full URL`);
  const [pathPart, hash] = href.split('#');
  const path = decodeURI(pathPart);

  // A file in public/ (has an extension and no trailing slash).
  if (!path.endsWith('/') && /\.[a-z0-9]+$/i.test(path)) return assetHref(path) + (hash ? `#${hash}` : '');

  const p = normalisePath(path);
  if (sectionPaths.has(p)) {
    if (hash) getItem(p.slice(1, -1), hash);
    else getSection(p.slice(1, -1));
    return href;
  }
  // Below, only the page is checked; an #anchor on it is checked by scripts/check-links.py.
  if (listRoutes.has(p)) return href;
  if (/^\/(news\/)?page\/\d+\/$/.test(p)) return href;
  const cat = p.match(/^\/category\/([^/]+)\//);
  if (cat && categories.some((c) => c.slug === cat[1])) return href;
  if (claimed(p) || findEntry(p)) return href;
  throw new Error(`checkedHref: "${href}" does not match any page on the site`);
}
