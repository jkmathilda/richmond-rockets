/**
 * Loads the imported WordPress content from src/data/*.json.
 *
 * The JSON files are produced by the import scripts in scripts/import/.
 * Every loader tolerates a missing file (returns an empty list) so the site
 * still builds before any content has been imported.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Category {
  name: string;
  slug: string;
}

export interface FeaturedImage {
  src: string;
  width?: number;
  height?: number;
  alt?: string;
}

export interface Page {
  id: number;
  slug: string;
  path: string;
  title: string;
  date: string;
  modified: string;
  html: string;
  excluded?: string | boolean;
  /** Shown above the content, as the old theme did (about 1024px wide). */
  featuredImage?: FeaturedImage | null;
}

export interface Post {
  id: number;
  slug: string;
  path: string;
  title: string;
  date: string;
  modified: string;
  excerptHtml: string;
  html: string;
  categories: Category[];
  /** Square crop (480x480) for homepage cards. */
  featuredImage: FeaturedImage | null;
  /** About 1024px wide, uncropped, for news lists. */
  featuredImageLarge?: FeaturedImage | null;
  /** The original upload. */
  featuredImageFull?: FeaturedImage | string | null;
}

export interface ProductImage {
  src: string;
  thumbnail?: string;
  srcset?: string;
  alt?: string;
}

export interface Product {
  id: number;
  slug: string;
  path: string;
  name: string;
  priceText: string;
  shortDescriptionHtml: string;
  descriptionHtml: string;
  inStock: boolean;
  attributes: { name: string; options: string[] }[];
  images: ProductImage[];
}

export interface VolunteerOpp {
  id: number;
  slug: string;
  path: string;
  title: string;
  html: string;
  when?: string;
  where?: string;
  openSpots?: string;
}

function load<T>(name: string): T[] {
  const file = join(process.cwd(), 'src', 'data', `${name}.json`);
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, 'utf8'));
  return Array.isArray(data) ? data : [];
}

/** Makes sure a site path starts and ends with a slash. */
export function normalisePath(path: string): string {
  let p = (path || '/').trim();
  if (!p.startsWith('/')) p = '/' + p;
  if (!p.endsWith('/')) p += '/';
  return p;
}

/** '/practices/' -> 'practices' (the form Astro wants for route params). */
export function pathToParam(path: string): string {
  return decodeURIComponent(normalisePath(path).slice(1, -1));
}

export const pages: Page[] = load<Page>('pages').map((p) => ({
  ...p,
  path: normalisePath(p.path),
}));

export const posts: Post[] = load<Post>('posts')
  .map((p) => ({ ...p, path: normalisePath(p.path), categories: p.categories ?? [] }))
  .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

export const categories: Category[] = (() => {
  const listed = load<Category>('categories');
  const used = new Map<string, Category>();
  for (const post of posts) for (const c of post.categories) used.set(c.slug, c);
  for (const c of listed) if (used.has(c.slug)) used.set(c.slug, { name: c.name, slug: c.slug });
  return [...used.values()].sort((a, b) => a.name.localeCompare(b.name));
})();

export const products: Product[] = load<Product>('products').map((p) => ({
  ...p,
  path: normalisePath(p.path),
  attributes: p.attributes ?? [],
  images: p.images ?? [],
}));

export const volunteerOpps: VolunteerOpp[] = load<VolunteerOpp>('volunteer-opps').map((o) => ({
  ...o,
  path: normalisePath(o.path),
}));

/** '2026-11-26T10:00:00' -> '2026-11-26' (the format the club site has always used). */
export function formatDate(date: string): string {
  return (date || '').slice(0, 10);
}

/** Removes tags so a title containing HTML entities/markup can be used in <title>. */
export function plainText(html: string): string {
  return (html || '')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#0?38;/g, '&')
    .replace(/&#8211;/g, '–')
    .replace(/&#8217;/g, '’')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out.length ? out : [[]];
}

export function postsInCategory(slug: string): Post[] {
  return posts.filter((p) => p.categories.some((c) => c.slug === slug));
}
