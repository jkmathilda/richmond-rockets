# Richmond Rockets Speed Skating Club website

A static rebuild of [richmondrockets.org](https://www.richmondrockets.org), made with [Astro](https://astro.build).
The pages, news posts and images were imported from the club's original WordPress site; the design
(header, menus, homepage sections, news lists, footer, colours, type) is a hand-written replica of the old theme.

## Running it

You need Node.js 20 or newer.

```sh
npm install        # once
npm run dev        # local preview at http://localhost:4321 (reloads as you edit)
npm run build      # builds the finished site into dist/
npm run preview    # serves dist/ locally to check the build
```

`dist/` is plain HTML, CSS and images. It can be uploaded to any static web host.

## Where things are

```
src/
  data/
    site.ts              club name, menus, footer links, social links   <- edit menus here
    home.ts              homepage slides, intro text, logos, sponsors   <- edit homepage here
    pages.json           imported WordPress pages      (generated, see below)
    posts.json           imported news posts           (generated)
    categories.json, products.json, volunteer-opps.json  (generated)
  layouts/BaseLayout.astro   the shell around every page (head, header, footer)
  components/                header, footer, menu, slider, news cards, pagination ...
    EntryContent.astro       wrapper for imported page/post HTML; adds:
    Lightbox.astro             photo viewer for gallery photos and linked images
    ContentTabs.astro          turns the old tabbed sections (event pages) into tabs
  pages/                     one file per kind of address (see "Addresses")
  styles/
    global.css               colours, fonts, buttons, shared pieces
    content.css              styling for the imported WordPress content
  utils/content.ts           reads the JSON files
public/
  favicon.png
  wp/wp-content/uploads/     images and documents, at the same addresses as on the old site
  docs/                      older PDF documents linked from some pages
scripts/import/              the WordPress importer that generates src/data/*.json and public/wp/
```

### Addresses

| Address | File |
| --- | --- |
| `/` | `src/pages/index.astro` (sections in `src/components/HomePage.astro`) |
| `/page/2/` ... | `src/pages/page/[page].astro` (homepage with older news in the grid) |
| `/news/`, `/news/page/2/` ... | `src/pages/news/` (10 posts per page) |
| `/category/<name>/` | `src/pages/category/[slug]/[...page].astro` |
| every page (`/practices/`) and post (`/2026/11/some-title/`) | `src/pages/[...path].astro` |
| `/store/`, `/shop/`, `/product/<name>/` | `src/pages/store.astro`, `src/pages/shop.astro`, `src/pages/product/[slug].astro` |
| `/volunteer-opportunity/<name>/` | `src/pages/volunteer-opportunity/[slug].astro` |
| not found | `src/pages/404.astro` |

All addresses end with a slash, as they did on the old site.

## Common jobs

### Change a menu or footer link

Open `src/data/site.ts`. Each menu is a list of entries like this:

```ts
{ label: 'Practice Schedule', href: '/practices/' },
```

- `navLeft` and `navRight` are the menus either side of the logo; an entry's `children` are its dropdown.
- `topBarLinks` / `topBarSocial` are the red bar at the very top.
- `footerLinks` / `footerSocial` are the footer.

On phones all of these are combined into the single toggle menu automatically.

### Change the homepage

Open `src/data/home.ts`: the three feature slides (title, text, button, photo), the intro text and buttons,
the Speed Skating Canada / BC logos, and the sponsor tiers. The "Rocket News" grid fills itself from the latest posts.

### Add a news post

Posts live in `src/data/posts.json`, newest first. Add an entry at the top:

```json
{
  "id": 5001,
  "slug": "spring-camp-recap",
  "path": "/2027/04/spring-camp-recap/",
  "title": "Spring Camp Recap",
  "date": "2027-04-12T09:00:00",
  "modified": "2027-04-12T09:00:00",
  "excerptHtml": "<p>A short summary shown in the news list.</p>",
  "html": "<p>The full article, as HTML.</p><p><img src=\"/wp/wp-content/uploads/2027/04/camp.jpg\" alt=\"Skaters at camp\"></p>",
  "categories": [{ "name": "General News", "slug": "news" }],
  "featuredImage": { "src": "/wp/wp-content/uploads/2027/04/camp.jpg", "width": 1200, "height": 800, "alt": "" },
  "featuredImageLarge": { "src": "/wp/wp-content/uploads/2027/04/camp.jpg", "width": 1200, "height": 800, "alt": "" },
  "featuredImageFull": { "src": "/wp/wp-content/uploads/2027/04/camp.jpg", "width": 1200, "height": 800, "alt": "" }
}
```

- `id` must be a number no other post uses; `path` is the address and must start and end with `/`.
- Put the images in `public/wp/wp-content/uploads/<year>/<month>/` and refer to them as `/wp/wp-content/uploads/...`.
- `featuredImage` is the picture on the homepage card (shown cropped). `featuredImageLarge` (about 1024px wide) is shown
  in the news list and above the post itself; `featuredImageFull` is the original upload, used only if there is no large one.
  Use `null` for no picture. One image file can be used for all three.
- Photos: a link around an image (`<a href="big.jpg"><img src="small.jpg"></a>`) opens in the lightbox. For a photo gallery use
  `<div class="rr-gallery">` with one `<figure class="rr-gallery-item" style="--w:300;--h:200"><a href="big.jpg"><img src="small.jpg" width="300" height="200" alt="..."></a></figure>`
  per photo (`--w`/`--h` are the small image's width and height); see `src/styles/content.css`.
- Run `npm run dev` to check it, then build and publish.

Note: re-running the importer in `scripts/import/` regenerates `posts.json` from the WordPress snapshot and would
drop hand-added posts. Once the WordPress site is retired, treat the JSON files as the source and stop using the importer.

### Edit a page

Find the page in `src/data/pages.json` by its `path` and edit its `html`. To add a page, add an entry with a new `id`, `path`, `title` and `html`.

## Not working yet

- **Forms** (registration, intent, polls, health declarations, mailing-list sign-up, volunteer sign-up): a static site cannot receive submissions. Each form is replaced by a grey notice box (`rr-form-placeholder`). They need a form service or links to the club's registration system.
- **Store checkout**: `/store/`, `/shop/` and the product page show the item for information only; `/cart/`, `/checkout/` and `/my-account/` are placeholders. The `/store/` page links to the club's external online store as before.
- **Search**: the old search box was removed because there is nothing to answer searches.
- Pages that exposed members' personal data on the old site, and pages that were empty, show "This page is not available on the new site yet."

## Differences from the old site worth knowing

- The "Built with Layers" credit is gone, and the footer year updates itself each time the site is built.
- The "Membership" menu heading used to point at a deleted page; it now opens Registration & Documents.
- News lists show date and categories but not the WordPress author name.
- Fonts are the same system fonts the old site used (Helvetica Neue / Helvetica / Arial); nothing is loaded from Google.
- Sponsor logos are shown in fixed rows rather than as auto-rotating carousels.
- Photo galleries are justified rows like before, built with CSS only; photos open in a small built-in lightbox
  (Esc closes, arrow keys move) showing the ~1024px "large" size rather than the original upload.
- Tabbed sections on the event pages become tabs with a little script; on phones the tabs wrap onto several lines
  instead of turning into an accordion. Without JavaScript all sections are shown one after another.
- PDFs that were shown in an inline viewer are embedded with the browser's own PDF viewer (on phones only the link is shown).
- Links that were already dead on the old site (`/sheet/...`, the old `/user/Photos/...` albums) are plain text now.
