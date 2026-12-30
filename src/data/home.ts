/**
 * Homepage content: the banner at the top, the three "Explore the Club" quick
 * links, the welcome text and affiliation logos, and the sponsor tiers. The
 * "Rocket News" grid fills itself from the latest posts.
 *
 * Edit the text, links and image paths here. Images live under
 * public/wp/wp-content/uploads/ and are referenced by their site path.
 */

/** Banner at the top of the homepage. */
export const banner = {
  title: 'Short Track Speed Skating',
  /** Smaller line under the title. */
  subtitle: 'at the Richmond Olympic Oval',
  image: {
    src: '/wp/wp-content/uploads/2024/07/IMG_8014-scaled.jpg',
    width: 2560,
    height: 1707,
    alt: 'Rockets skaters racing on the short track at the Richmond Olympic Oval',
  },
  buttons: [
    { label: 'Try Speed Skating', href: '/try-speed-skating/' },
    { label: 'Programs & Schedule', href: '/programs/' },
  ],
};

/**
 * The three "Explore the Club" cards under the banner.
 *   label  the card's title
 *   href   the page it opens, starting and ending with "/" (add #name to open
 *          the page at one of its headings)
 *   text   one short line saying what is there
 * If an address does not exist, the site will not build and the error names it.
 */
export const quickLinks = [
  {
    label: 'Practice Schedule',
    href: '/practices/',
    text: 'See when and where we practise.',
  },
  {
    label: 'Upcoming Meets',
    href: '/competitions/#upcoming-meets',
    text: 'Find the next races, which we call meets.',
  },
  {
    label: 'Volunteering',
    href: '/volunteering/',
    text: 'Learn how families help out and how to sign up.',
  },
];

export interface Slide {
  title: string;
  text: string;
  button: { label: string; href: string };
  image: string;
}

/**
 * NOT SHOWN: the old homepage's feature slides (2026 events). Kept for reference;
 * src/components/HeroSlider.astro can still display them (<HeroSlider slides={slides} />).
 */
export const slides: Slide[] = [
  {
    title: 'BC Short Track Championship 2026',
    text: 'March 14-15, 2026, Richmond Olympic Oval',
    button: { label: 'Meet Information', href: '/bcst2026/' },
    image: '/wp/wp-content/uploads/2023/02/startrroc.jpg',
  },
  {
    title: 'Welcome to the Richmond Rockets',
    text: 'Try Speed Skating sessions available March 20 & 23, 2026',
    button: { label: 'Join our waitlist', href: '/contact-us/' },
    image: '/wp/wp-content/uploads/2024/07/IMG_0069-scaled.jpg',
  },
  {
    title: 'Richmond Rockets Oval Challenge',
    text: 'February 14, 2026, Richmond Olympic Oval',
    button: { label: 'Meet Information', href: '/rroc2026/' },
    image: '/wp/wp-content/uploads/2024/07/IMG_8014-scaled.jpg',
  },
];

/**
 * Welcome text and photo on the homepage (shown with `about` below the quick
 * links). `html` values may contain simple HTML. `buttons` were part of the old
 * homepage's blue intro block and are NOT SHOWN now (kept for reference).
 */
export const intro = {
  image: {
    src: '/wp/wp-content/uploads/2022/04/20220123_185359.jpg',
    width: 1807,
    height: 1355,
    alt: 'Richmond Rockets skaters on the ice',
  },
  html: `
    <p>The <em><strong>Richmond Rockets</strong></em> is a short track speed skating club in Richmond, BC, Canada. In short track, skaters race each other around a track on a hockey-size ice rink.</p>
    <p>We practise on the two Olympic-size hockey rinks at the <a href="http://richmondoval.ca/">Richmond Olympic Oval</a>, 6111 River Road, Richmond, BC.</p>
    <p>Questions about registration, the sport, our club, practice times, or membership and skate rental fees? Email <a href="mailto:info@richmondrockets.org">info@richmondrockets.org</a>.</p>
  `,
  buttons: [
    { label: 'Subscribe to our mailing list', href: '/mailing-list/' },
    { label: 'Registration', href: '/documents/' },
  ],
};

/** "About the club" text and the affiliation logos beside it (homepage, under the welcome text). */
export const about = {
  html: `
    <p>Our club was founded in 2006. We aim to provide training, coaching and social facilities for skaters and their families in the greater Richmond area of British Columbia. Speed skaters of all ages and abilities can develop, compete and enjoy the sport.</p>
    <p>The <em><strong>Richmond Rockets Speed Skating Club</strong></em> is a registered club under <a href="http://www.speed-skating.bc.ca/content/home.asp">Speed Skating BC (SSBC)</a>, which is linked with <a href="http://www.speedskating.ca/home">Speed Skating Canada (SSC)</a>.</p>
  `,
  logos: [
    {
      name: 'Speed Skating Canada',
      href: 'https://speedskating.ca',
      src: '/wp/wp-content/uploads/2022/04/logo_SSC-small-tagline.png',
      width: 231,
      height: 157,
    },
    {
      name: 'Speed Skating BC',
      href: 'https://speedskatingbc.ca',
      src: '/wp/wp-content/uploads/2022/04/logo_SSBC-small.png',
      width: 236,
      height: 157,
    },
  ],
};

/** Background photo behind the "Rocket News" grid. */
export const newsBackground = '/wp/wp-content/uploads/2017/03/FSJ3526.jpg';

export interface Sponsor {
  name: string;
  logo: string;
  href?: string;
  /** Show this logo large, on a row of its own. */
  featured?: boolean;
}

export interface SponsorTier {
  /** Controls the heading colour: gold, silver, bronze or merit. */
  level: 'gold' | 'silver' | 'bronze' | 'merit';
  title: string;
  sponsors: Sponsor[];
}

export const sponsorsIntro = {
  title: 'Sponsors',
  html: 'Thank you to RBC for supporting our growing sport. <a href="/contact-us/">Contact us</a> about sponsorship opportunities.',
};

export const sponsorTiers: SponsorTier[] = [
  {
    level: 'gold',
    title: 'Gold Sponsor',
    sponsors: [
      {
        name: 'RBC',
        logo: '/wp/wp-content/uploads/2025/09/RBC-logo.jpg',
        href: 'https://www.rbc.com/our-impact/apply-for-funding/index.html',
        featured: true,
      },
    ],
  },
];
