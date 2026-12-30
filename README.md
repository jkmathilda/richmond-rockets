# Richmond Rockets Speed Skating Club website

A static rebuild of [richmondrockets.org](https://www.richmondrockets.org), made with [Astro](https://astro.build).
The pages, news posts and images were imported from the club's original WordPress site. The design is new
(see "Styling" below); it keeps the club's red and blue as its main colours.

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
    outline.ts           the seven sections, their sub-items and anchor ids;
                         drives the Menu, section sub-navs and the footer   <- edit structure here
    site.ts              club name, logo, social links
    schedule.ts          practice schedule (/practices/, Programs)                          <- edit practice times here
    home.ts              homepage banner, welcome text, logos, sponsors                     <- edit homepage here
    pages.json           imported WordPress pages      (generated, see below)
    posts.json           imported news posts           (generated)
    categories.json, products.json, volunteer-opps.json  (generated)
  layouts/
    BaseLayout.astro     the shell around every page (head, header, footer)
    SectionLayout.astro  the seven section pages: title, intro, sticky "on this page" sub-nav
  components/
    Header.astro, SiteMenu.astro   logo, social icons, Menu button and the full-screen menu
    Footer.astro                   footer links (from outline.ts), Follow Us, copyright
    HomePage.astro                 the homepage (banner, quick links, welcome, news, sponsors)
    OutlineSection.astro           one sub-item of a section page (<section id> + heading)
    LegacyContent.astro            embeds an imported page/post on a section page
    LegacyLink.astro               checked link to an imported page/post
    RelatedList.astro              cards or a list linking to pages, posts, files, other sites
    ComingSoon.astro               "Coming soon" notice for outline items with no content yet
    EntryContent.astro             wrapper for imported page/post HTML; adds:
      Lightbox.astro                 photo viewer for gallery photos and linked images
      ContentTabs.astro              turns the old tabbed sections (event pages) into tabs
    HeroSlider.astro               the old homepage slider (not used at the moment)
    PageHeader.astro               the light-blue title band at the top of inner pages
    PostCard, PostList, PostSummary, PostMeta, Pagination, Sponsors, Product*, Icon
  pages/                     one file per kind of address (see "Addresses")
  styles/
    global.css               design tokens (colours, type scale, spacing), buttons, shared pieces
    fonts.css                the web fonts and their fallbacks
    sections.css             pieces shared by the seven section pages (notes, document lists, steps ...)
    content.css              styling for the imported WordPress content
  utils/
    content.ts               reads the JSON files
    links.ts                 build-time link checks: legacyHref, assetHref, checkedHref, findEntry
public/
  favicon.png
  wp/wp-content/uploads/     images and documents, at the same addresses as on the old site
  docs/                      older PDF documents linked from some pages
scripts/
  check-links.py             checks dist/ for broken internal links and anchors (run after a build)
  import/                    the WordPress importer that generates src/data/*.json and public/wp/
```

### Addresses

| Address | File |
| --- | --- |
| `/` | `src/pages/index.astro` (sections in `src/components/HomePage.astro`) |
| `/page/2/` ... | `src/pages/page/[page].astro` (old addresses; they lead to `/news/`) |
| `/try-speed-skating/`, `/programs/`, `/competitions/`, `/volunteering/`, `/about-us/`, `/member-resources/`, `/contact-us/` | `src/pages/<slug>/index.astro` (see "Section pages") |
| `/news/`, `/news/page/2/` ... | `src/pages/news/` (10 posts per page) |
| `/category/<name>/` | `src/pages/category/[slug]/[...page].astro` |
| `/practices/` | `src/pages/practices.astro` (times from `src/data/schedule.ts`) |
| `/volunteering/opportunities/`, `/volunteering/sign-up/`, `/admin/` | `src/pages/volunteering/`, `src/pages/admin/`: previews on `src/club/`; see `docs/volunteer-admin-plan.md` |
| every other page (`/safety-plan/`) and every post (`/2026/11/some-title/`) | `src/pages/[...path].astro` |
| `/store/`, `/shop/`, `/product/<name>/` | `src/pages/store.astro`, `src/pages/shop.astro`, `src/pages/product/[slug].astro` |
| `/volunteer-opportunity/<name>/` | `src/pages/volunteer-opportunity/[slug].astro` |
| not found | `src/pages/404.astro` |

All addresses end with a slash, as they did on the old site. Every imported page and post keeps its
address. The old `/competitions/` and `/contact-us/` pages now share their address with a section page:
`[...path].astro` skips them (`sectionPaths` in `outline.ts`) and their content is written into the
section page itself.

## Site structure: `src/data/outline.ts`

The site is organised in seven sections. Each section is one page; each sub-item is a part of that page
with an anchor, so it can be linked directly (`/programs/#registration`).

| Section | Address | Sub-items: anchor id (nested items indented) |
| --- | --- | --- |
| Try Speed Skating | `/try-speed-skating/` | `who-can-join`, `session-times-fees`, `equipment-safety`, `how-to-register`, `faq` |
| Programs | `/programs/` | `practice-schedule`, `intro-to-speed-skating`, `club-training`, `fees-schedule`, `registration` |
| Competitions | `/competitions/` | `upcoming-meets`, `hosted-meets`, `results` |
| Volunteering | `/volunteering/` | `how-it-works`, `family-commitment`, `roles-sign-up`, `log-hours` |
| About Us | `/about-us/` | `our-club`, `home-ice` (> `training-venue`, `oval-photos`), `coaches` (> `coach-photos`, `coach-bios`), `board`, `club-updates`, `sponsors` |
| Member Resources | `/member-resources/` | `equipment-clothing`, `documents-forms`, `policies` (> `safe-sport`, `code-of-conduct`, `withdrawal-policy`, `bylaws`) |
| Contact Us | `/contact-us/` | `contact-information`, `location-map`, `general-inquiries` |

`outline.ts` is the only place this structure is written down. From it come the Menu,
the "On this page" sub-nav of each section page, the section headings, and the footer
(`footerLinks`, which refer to anchors through `outlineHref('programs', 'registration')`, so a wrong id
fails the build). `menuExtraLinks` are the Menu's extra links (Practice Schedule, News) that are not part
of the outline, and `iceRegStore` is the Menu's Store item.

- **Rename a heading**: change its `title`. Everything follows.
- **Do not change an `id`** unless you mean to: ids are addresses (menu, footer, bookmarks, links in posts).
- **Add a sub-item**: add `{ title, id }` to the section's `items` (or to an item's `children`), then add a
  matching `<OutlineSection>` to the section page. The build fails until both exist.

## Section pages

Each section page is `src/pages/<slug>/index.astro` and looks like this:

```astro
---
import SectionLayout from '../../layouts/SectionLayout.astro';
import OutlineSection from '../../components/OutlineSection.astro';
import LegacyContent from '../../components/LegacyContent.astro';
import LegacyLink from '../../components/LegacyLink.astro';
import RelatedList from '../../components/RelatedList.astro';
import ComingSoon from '../../components/ComingSoon.astro';
import { postsInCategory } from '../../utils/content';
---

<SectionLayout page="competitions">
  <p slot="intro">Optional one or two sentences under the page title.</p>

  <OutlineSection page="competitions" id="upcoming-meets">
    <LegacyContent path="/events-release/" />
  </OutlineSection>

  <OutlineSection page="competitions" id="hosted-meets">
    <p>Your text ... see <LegacyLink path="/rroc2026/" />.</p>
    <RelatedList paths={['/rroc2026/', '/rroc2025/', '/rroc2024/', '/rroc2023/']} layout="list" />
  </OutlineSection>

  <OutlineSection page="competitions" id="results">
    <RelatedList posts={postsInCategory('competitions').slice(0, 6)}
                 more={{ href: '/category/competitions/', label: 'All competition news' }} />
  </OutlineSection>
</SectionLayout>
```

Rules:

- Use one `<OutlineSection page="<slug>" id="<id>">` per outline item, in outline order. It writes the
  `<section id>` and the heading (title from `outline.ts`: `<h2>` for sub-items, `<h3>` for nested ones).
  Nested items go inside their parent's `OutlineSection`. Do not write these headings or ids by hand.
- `SectionLayout` checks that every anchor id of the section appears exactly once on the page; a missing
  or duplicated id stops the build with a message naming it. Do not reuse an outline id for anything else.
- Inside a section, use `<h3>`/`<h4>` for your own sub-headings (or `<h4>` inside a nested item).
- Never invent club facts (fees, times, names, policies). Reuse imported content (`LegacyContent`, `LegacyLink`)
  or leave a `<ComingSoon>`.

### When sources disagree: 2026-27 wins

The website manager's rule: "If anything collides, follow 26-27 information." Where two pieces of content contradict
each other, the site states only the 2026-27 value (content labelled 2026-27 / Fall 2026, or dated/modified for this
season: the `/practices/` schedule, the Fall 2026-27 process on `/documents/`, the Volunteer Agreement and Equipment
Rental Terms of October 2026, the 2026-2027 board; check `modified` in `pages.json` when unsure).

- Section pages say the 2026-27 value plainly, without "sources disagree" notes.
- Imported pages that present themselves as current are corrected in the importer (`CONTENT_PATCHES`, see
  `scripts/import/README.md`) and the JSON regenerated, so a re-import keeps the fix (while the importer is in use,
  do not hand-edit `src/data/*.json` for this).
- Dated posts and past-season pages (old news, 2025 intent forms) are records of their time and are not rewritten;
  section pages link to them as past/archive and never quote their old values as current.
- If no 2026-27 source covers either side, nothing is changed. Do not carry an older detail forward as current
  unless the 2026-27 source agrees with it.

Components:

| Component | Props | Use |
| --- | --- | --- |
| `SectionLayout` (`src/layouts/`) | `page` (slug), `title?`, `description?`, `image?`; slots: `intro`, default | the page shell |
| `OutlineSection` | `page`, `id` | one outline item: `<section id>` + heading |
| `LegacyContent` | `path`, `title?` (true = item's own title, or a string), `feature?` (featured image), `link?` ("view as a separate page" link) | shows an imported page or post here, without copying it; galleries, lightbox, tabs, PDF embeds and form placeholders keep working. The original address keeps working too. |
| `LegacyLink` | `path`, `hash?`, `class?`; slot = link text (default: the item's title) | link to an imported page, post, product or volunteer opportunity; the build fails if it does not exist |
| `RelatedList` | `paths?`, `posts?`, `links?` (`{ href, title, description?, image? }`), `layout?` (`'cards'` / `'list'`), `heading?`, `more?` (`{ href, label }`), `excerpts?` | cards or a list of related pages, posts, PDFs or other sites; every internal link is checked |
| `ComingSoon` | `what` (phrase completing "Coming soon: ___."); optional slot for a second line | quiet notice for an outline item with no content yet; find what is left with `grep -rl data-coming-soon dist` |

In TypeScript (lists, data), `src/utils/links.ts` has the same checks: `legacyHref('/practices/')`,
`assetHref('/docs/RRSSC - Privacy Policy.pdf')` (checks the file is in `public/` and URL-encodes it),
`checkedHref(href)` (any internal link, including `/programs/#registration`), `findEntry(path)`.
For anchors in `outline.ts` use `outlineHref(slug, id)`.

### Checking links

```sh
npm run build
python3 scripts/check-links.py          # add --verbose to list every warning
```

It checks every internal link, image and file in `dist/`, every `#anchor` (broken anchors to section pages
are errors, broken anchors inside old imported content are warnings), that every page and post in
`src/data/*.json` was built, and that no section page repeats an id. It exits with an error if anything
is broken.

## Styling

The look: the club's red and blue on white and light "ice" blue surfaces, deep navy for the frame (Menu,
footer, news band), condensed italic headings that lean forward like a skater, and one recurring mark, the
**lane stripe** (a slanted red bar next to a blue bar) above headings and along the header and footer.
The faint oval outline in title bands and on the Try Speed Skating card is the short track.

**Fonts** (self-hosted from npm, latin only, nothing loaded from Google):

- *Barlow Condensed* Bold and Bold Italic (`@fontsource/barlow-condensed`): page titles, section headings,
  buttons, labels. Class `display` gives any heading the italic condensed style.
- *Figtree* (`@fontsource-variable/figtree`): all body text.

They are imported in `BaseLayout.astro` (which also preloads two of the files) and set up in `fonts.css`,
with size-adjusted Arial / Arial Narrow fallbacks so the page does not jump while the fonts load.

**Colours** are defined once at the top of `src/styles/global.css`. Use the roles (`--color-text`,
`--color-link`, `--color-accent` ...) or the scales in components; do not type hex values.

| Token | Value | Use |
| --- | --- | --- |
| `--red-500` | `#e8252c` | the logo's red: stripes and shapes |
| `--red-600` | `#d71f28` | red buttons (main call to action), the Sponsors band |
| `--blue-500` | `#009eec` | the club's sky blue: stripes, bullets, accents (not for text on white) |
| `--blue-600` | `#0077c8` | blue buttons, focus ring |
| `--blue-700` | `#0068b0` | links |
| `--navy-900` | `#0a2540` | Menu, footer, news band, table headings |
| `--ink-*` | | neutral greys (text `--ink-800`, muted `--ink-600`, borders `--ink-200`, panels `--ink-50`) |

All text colours meet WCAG AA contrast on the backgrounds they are used on. The yellow focus ring
(`--yellow-400`, the helmet yellow) is only for dark backgrounds.

**Type and space**: a fluid type scale (`--step--2` ... `--step-5`), `--measure` (about 68 characters) as the
maximum width of running text, a spacing scale (`--space-3xs` ... `--space-2xl`, `--space-section` for the
top and bottom of page bands), radii (`--radius-s`, `--radius`, `--radius-l`) and shadows (`--shadow-s/m/l`).

**Buttons**: `class="button"` (blue), `button button--primary` (red), `button button--ghost` (white outline on
photos and dark bands). Put several in `<p class="button-row">`.

**Section pages**: the title band, sub-nav and outline headings come from `SectionLayout.astro`. Inside a
section use plain `<h3>`/`<h4>` and the classes listed at the top of `src/styles/sections.css`
(`note`, `bullets`, `steps`, `checklist`, `doc-list`, `disclosure`, `embedded`, `table-wrap`); only styles
that one page alone needs stay in that page's `<style>` block.

**Imported content** is styled in `content.css`: tables get a navy heading row and zebra rows, old tabbed
sections become tabs (`ContentTabs.astro`), and the few inline colours and fonts in old posts are mapped
onto the palette.

Motion is limited to small hover lifts and the Menu fading in; it is switched off for visitors who ask
their system for reduced motion.

## Common jobs

### Change the menu or footer

- Sections, sub-items and their order: `src/data/outline.ts` (see "Site structure" above).
- The Menu's extra links (Practice Schedule, News): `menuExtraLinks` in `src/data/outline.ts`.
- The Menu's Store item: `iceRegStore` in `src/data/outline.ts`. **Update its address each season.**
- Footer links: `footerLinks` in `src/data/outline.ts`.
- Social icons: `headerSocial` (header and Menu) and `footerSocial` (footer) in `src/data/site.ts`.

The Menu button opens the same full-screen menu on every screen size (`src/components/SiteMenu.astro`).
Without JavaScript the button is replaced by a link to the homepage, which then lists the seven sections.

### Change the homepage

Open `src/data/home.ts`: the banner (title, photo, the two buttons), the three "Explore the Club"
links (`quickLinks`), the welcome text and photo, the Speed Skating Canada / BC logos, and the sponsor tiers.
"Rocket News" shows the three latest posts by itself.
The old feature slides (`slides`) are still in `home.ts` but not shown; `HeroSlider.astro` can show them again.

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

- **Forms** (registration, intent, polls, health declarations, mailing-list sign-up, volunteer sign-up): a static site cannot receive submissions. Each form is replaced by a light-blue notice box (`rr-form-placeholder`). They need a form service or links to the club's registration system.
- **Store checkout**: `/store/`, `/shop/` and the product page show the item for information only; `/cart/`, `/checkout/` and `/my-account/` are placeholders. The `/store/` page links to the club's external online store as before.
- **Search**: the old search box was removed because there is nothing to answer searches.
- Pages that exposed members' personal data on the old site, and pages that were empty, show "This page is not available on the new site yet."

## Differences from the old site worth knowing

- The "Built with Layers" credit is gone, and the footer year updates itself each time the site is built.
- The header is new: logo on the left, Instagram, Facebook and a Menu button on the right. The old red top bar,
  the menus either side of the logo and the old footer links are gone; the menu and footer follow `outline.ts`.
- News lists show date and categories but not the WordPress author name.
- The design and fonts are new (Barlow Condensed and Figtree, served from the site itself; nothing is loaded from Google).
- Sponsor logos are shown in fixed rows rather than as auto-rotating carousels.
- Photo galleries are justified rows like before, built with CSS only; photos open in a small built-in lightbox
  (Esc closes, arrow keys move) showing the ~1024px "large" size rather than the original upload.
- Tabbed sections on the event pages become tabs with a little script; on phones the tabs wrap onto several lines
  instead of turning into an accordion. Without JavaScript all sections are shown one after another.
- PDFs that were shown in an inline viewer are embedded with the browser's own PDF viewer (on phones only the link is shown).
- Links that were already dead on the old site (`/sheet/...`, the old `/user/Photos/...` albums) are plain text now.
