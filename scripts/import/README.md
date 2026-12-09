# WordPress content importer

Turns the REST API snapshot of richmondrockets.org in `snapshot/` into `src/data/*.json`, and mirrors
the uploads those files reference into `public/wp/wp-content/uploads/` (same paths as the live site).

## Re-run

```sh
python3 -I scripts/import/import_wp.py                # import, then download missing media (4 parallel curl)
python3 -I scripts/import/import_wp.py --no-download  # rebuild JSON only
python3 -I scripts/import/import_wp.py --prune        # also delete uploads nothing refers to any more
```

It needs only Python 3 (stdlib) and `curl`. Media files already on disk are skipped, so re-runs are cheap.
Each run writes `last-run.json` (counts, media size, 404s, excluded pages, form placeholders, validation problems,
and `unreferencedUploads`: files in `public/wp/wp-content/uploads/` that neither the JSON nor anything in `src/` uses,
e.g. thumbnail sizes left over from an earlier run. `--prune` deletes them; they can only be downloaded again while the
old WordPress site is still online).
Exit code 1 means validation found problems.

## Refreshing the snapshot

`snapshot/api/` holds raw responses from `https://www.richmondrockets.org/wp-json/`:

| file | source |
| --- | --- |
| `pages.json` | `wp/v2/pages?per_page=100` |
| `posts-1.json` | `wp/v2/posts?per_page=100&page=1` |
| `media-N.json` | `wp/v2/media?per_page=100&page=N` (add more pages as needed; the script reads them in order until one is missing) |
| `categories.json` | `wp/v2/categories?per_page=100` |
| `products.json` | `wc/store/v1/products` |
| `product_wp.json` | `wp/v2/product` |
| `volunteer_opp.json` | `wp/v2/volunteer_opp` |

`snapshot/html/` holds rendered pages (home, news, a post, practices, store). They are only scanned for upload URLs
(e.g. header logo, sponsor logos, slider backgrounds on the home page).

Use plain `curl` (its default user agent): the host answers a browser-like UA with 406.
Do not fetch robots-disallowed paths (`wc-logs`, `woocommerce_transient_files`, `woocommerce_uploads`).
If more than 100 posts exist, add `posts-2.json` and extend the loader.

## Hand-made decisions (top of `import_wp.py`)

- `PRIVACY_EXCLUDED`: pages kept with `html: ""` and an `excluded` reason because they expose member data.
- `WOO_PAGES`: cart/checkout/my-account bodies replaced with a placeholder.
- `PATH_ALIASES` / `EXTRA_ID_PATHS`: links that redirect, or point at a dead `?page_id`, on the live site.
- `DEAD_LINK_PREFIXES`: internal links that were already 404 on the live site; the link is removed, the text kept.
- `DEAD_EXTERNAL_IMAGES`: hot-linked images that no longer exist on the other site; the `<img>` is removed.
- `CONTENT_PATCHES`: corrections to pages that present themselves as current but contradict a 2026-27 source
  (rule: "if anything collides, follow 2026-27 information"; see the main README). Each entry is
  `{path, old, new, reason, source}`: `old` is the exact cleaned HTML (write non-breaking spaces as ` `),
  replaced by `new` after cleaning. If a page is missing or `old` is not found exactly once, the import stops with an
  error naming the patch, so a refreshed snapshot is never patched blindly: re-check the page and update or drop
  the patch. Applied patches are listed in `last-run.json` (`contentPatches`); the original wording stays in
  `snapshot/api/pages.json`. Dated posts and past-season pages are never patched.
  Current patches (all on `/membership-fees/`): Group 1 name, Sunday times and footnote of the lesson table (from the
  2026-27 `/practices/` schedule), the volunteer minimum (20 hours, from the October 2026 Volunteer Agreement) and
  how to get a Try Speed Skating trial (the waitlist, from the Fall 2026-27 process on `/documents/`).

## What the cleaner changes in the HTML

Besides making links site-relative and replacing forms (see `src/data/README.md`):

- `[gallery]` output (150px thumbnail grid + inline `<style>`) becomes `<div class="rr-gallery">` justified rows: each
  photo uses WordPress's "medium" size as thumbnail and links to the "large" size (about 1024px) for the lightbox.
  Sizes are looked up in the media snapshot (`media-N.json`); those files are then downloaded like any other upload.
- Links to attachment pages (`/2026/03/post/photo-slug/`, which do not exist on the static site) point at the "large" image.
- "PDF Embedder" blocks become an embedded PDF plus a link.
- Posts get `featuredImageLarge`, pages with a featured image get `featuredImage` (both the "large" size).
