/**
 * The site outline: the seven sections of the site, their sub-items and the
 * anchor id of every sub-item. This one file drives
 *
 *   - the Menu (header overlay)             src/components/SiteMenu.astro
 *   - the seven entry-point cards on Home   src/components/HomePage.astro
 *   - the sticky in-page sub-nav            src/layouts/SectionLayout.astro
 *   - the section headings on each page     src/components/OutlineSection.astro
 *   - the footer links                      src/components/Footer.astro
 *
 * Each section is one page, src/pages/<slug>/index.astro, at /<slug>/.
 * Each sub-item is a <section id="<id>"> on that page, so it can be linked as
 * /<slug>/#<id>. Ids are part of the site's addresses: renaming a title is
 * fine, changing an id breaks links (menus, footer, bookmarks). The build
 * fails if a section page is missing one of its ids (see SectionLayout).
 *
 * To add a sub-item: add it here, then add a matching
 * <OutlineSection page="<slug>" id="<id>"> block to the section page.
 */

export interface OutlineItem {
  /** Heading shown on the page and in the menus. */
  title: string;
  /** Anchor id on the section page: lowercase, words joined by '-', unique within the page. */
  id: string;
  /** Nested sub-sub-items (rendered as <h3> sections inside this one). */
  children?: OutlineItem[];
}

export interface OutlineSection {
  /** URL segment and folder name under src/pages/. */
  slug: string;
  title: string;
  /** Page address, always `/${slug}/`. */
  href: string;
  /** One line for the Home entry-point card (keep it general; no facts that need checking). */
  blurb: string;
  items: OutlineItem[];
}

function section(s: Omit<OutlineSection, 'href'>): OutlineSection {
  return { ...s, href: `/${s.slug}/` };
}

export const outline: OutlineSection[] = [
  section({
    slug: 'try-speed-skating',
    title: 'Try Speed Skating',
    blurb: 'New to the sport? How to try speed skating, what to wear and how to sign up.',
    items: [
      { title: 'Who Can Join & What to Expect', id: 'who-can-join' },
      { title: 'Session Times & Fees', id: 'session-times-fees' },
      { title: 'Equipment & Safety', id: 'equipment-safety' },
      { title: 'How to Register', id: 'how-to-register' },
      { title: 'Frequently Asked Questions', id: 'faq' },
    ],
  }),
  section({
    slug: 'programs',
    title: 'Programs',
    blurb: 'The practice schedule, our programs and training groups, fees and registration.',
    items: [
      { title: 'Practice Schedule', id: 'practice-schedule' },
      { title: 'Intro to Speed Skating', id: 'intro-to-speed-skating' },
      { title: 'Club Training & Training Groups', id: 'club-training' },
      { title: 'Fees', id: 'fees-schedule' },
      { title: 'Registration & Renewal', id: 'registration' },
    ],
  }),
  section({
    slug: 'competitions',
    title: 'Competitions',
    blurb: 'Upcoming competitions (called meets), the meets we host, and our results.',
    items: [
      { title: 'Upcoming Meets & Competition Calendar', id: 'upcoming-meets' },
      { title: 'Rockets-Hosted Meets', id: 'hosted-meets' },
      { title: 'Results & Highlights', id: 'results' },
    ],
  }),
  section({
    slug: 'volunteering',
    title: 'Volunteering',
    blurb: 'How volunteering works, the family commitment, roles and logging your hours.',
    items: [
      { title: 'How Volunteering Works', id: 'how-it-works' },
      { title: 'Family Volunteer Commitment (20 Hours per Season)', id: 'family-commitment' },
      { title: 'Volunteer Roles & Sign-Up', id: 'roles-sign-up' },
      { title: 'How to Log Your Hours', id: 'log-hours' },
    ],
  }),
  section({
    slug: 'about-us',
    title: 'About Us',
    blurb: 'Our club, our home ice, our coaches and board, club news and our sponsors.',
    items: [
      { title: 'Our Club', id: 'our-club' },
      {
        title: 'Our Home Ice: Richmond Olympic Oval',
        id: 'home-ice',
        children: [
          { title: 'Introduction to Our Training Venue', id: 'training-venue' },
          { title: 'Photos of Rockets Skaters at the Oval', id: 'oval-photos' },
        ],
      },
      {
        title: 'Meet Our Coaches',
        id: 'coaches',
        children: [
          { title: 'Coach Photos & Names', id: 'coach-photos' },
          { title: 'Short Bios & Coaching', id: 'coach-bios' },
        ],
      },
      { title: 'Board of Directors', id: 'board' },
      { title: 'Club Updates & Events', id: 'club-updates' },
      { title: 'Club Partners & Sponsors', id: 'sponsors' },
    ],
  }),
  section({
    slug: 'member-resources',
    title: 'Member Resources',
    blurb: 'Equipment and clothing, documents and forms, and club policies.',
    items: [
      { title: 'Equipment & Clothing', id: 'equipment-clothing' },
      { title: 'Documents & Forms', id: 'documents-forms' },
      {
        title: 'Policies & Governance',
        id: 'policies',
        children: [
          { title: 'Safe Sport & Safety Policies', id: 'safe-sport' },
          { title: 'Code of Conduct', id: 'code-of-conduct' },
          { title: 'Withdrawal Policy', id: 'withdrawal-policy' },
          { title: 'Bylaws & Constitution', id: 'bylaws' },
        ],
      },
    ],
  }),
  section({
    slug: 'contact-us',
    title: 'Contact Us',
    blurb: 'How to reach the club and how to find us at the Richmond Olympic Oval.',
    items: [
      { title: 'Contact Information', id: 'contact-information' },
      { title: 'Richmond Olympic Oval Location & Map', id: 'location-map' },
      { title: 'General Inquiries', id: 'general-inquiries' },
    ],
  }),
];

export type SectionSlug =
  | 'try-speed-skating'
  | 'programs'
  | 'competitions'
  | 'volunteering'
  | 'about-us'
  | 'member-resources'
  | 'contact-us';

/** The section with this slug; throws (failing the build) if there is none. */
export function getSection(slug: string): OutlineSection {
  const s = outline.find((x) => x.slug === slug);
  if (!s) throw new Error(`outline.ts: no section "${slug}"`);
  return s;
}

/** Every item of a section, depth first, with its depth (1 = sub-item, 2 = sub-sub-item). */
export function flatItems(slug: string): { item: OutlineItem; depth: number }[] {
  const out: { item: OutlineItem; depth: number }[] = [];
  const walk = (items: OutlineItem[], depth: number) => {
    for (const item of items) {
      out.push({ item, depth });
      if (item.children) walk(item.children, depth + 1);
    }
  };
  walk(getSection(slug).items, 1);
  return out;
}

/** The item with this id in a section; throws (failing the build) if there is none. */
export function getItem(slug: string, id: string): { item: OutlineItem; depth: number } {
  const found = flatItems(slug).find((x) => x.item.id === id);
  if (!found) throw new Error(`outline.ts: section "${slug}" has no item with id "${id}"`);
  return found;
}

/** '/programs/' or '/programs/#registration'; throws if the section or id does not exist. */
export function outlineHref(slug: string, id?: string): string {
  const s = getSection(slug);
  if (!id) return s.href;
  getItem(slug, id);
  return `${s.href}#${id}`;
}

/** Every page address claimed by a section page (imported pages at these paths are not routed). */
export const sectionPaths = new Set(outline.map((s) => s.href));

export interface MenuLink {
  label: string;
  href: string;
}

/**
 * Links in the Menu's secondary area. These pages exist on the site but are not
 * in the outline, so they are listed here rather than under a section.
 */
export const menuExtraLinks: MenuLink[] = [
  { label: 'Practice Schedule', href: '/practices/' },
  { label: 'News', href: '/news/' },
  { label: 'Store', href: '/store/' },
];

/** Footer links, in order. Section anchors are checked against the outline at build time. */
export const footerLinks: MenuLink[] = [
  { label: 'Contact Us', href: outlineHref('contact-us') },
  { label: 'Practice Schedule', href: '/practices/' },
  { label: 'Registration', href: outlineHref('programs', 'registration') },
  { label: 'FAQ', href: outlineHref('try-speed-skating', 'faq') },
  { label: 'Privacy Policy', href: encodeURI('/docs/RRSSC - Privacy Policy.pdf') },
  { label: 'Safe Sport & Policies', href: outlineHref('member-resources', 'policies') },
  { label: 'Withdrawal Policy', href: '/withdrawal-policy/' },
  { label: 'Club Partners & Sponsors', href: outlineHref('about-us', 'sponsors') },
];
