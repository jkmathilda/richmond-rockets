/**
 * Homepage content: the banner at the top, the welcome text and affiliation
 * logos, and the sponsor tiers. The seven entry-point cards come from
 * src/data/outline.ts; the "Rocket News" grid fills itself from the latest posts.
 *
 * Edit the text, links and image paths here. Images live under
 * public/wp/wp-content/uploads/ and are referenced by their site path.
 */

/** Banner at the top of the homepage. */
export const banner = {
  title: 'Short Track Speed Skating at the Richmond Olympic Oval',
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
 * Welcome text and photo on the homepage (shown with `about` below the section
 * cards). `html` values may contain simple HTML. `buttons` were part of the old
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
    <p>The <em><strong>Richmond Rockets</strong></em> is a short track speed skating club based in Richmond, BC, Canada. We run our practice sessions out of the two Olympic size hockey rinks at the <a href="http://richmondoval.ca/">Richmond Olympic Oval</a>, located at 6111 River Road, Richmond, BC.</p>
    <p>For registration, more information on the sport of short track speed skating, about our club, our practice times, our membership &amp; skates rental fees you can also email us at <a href="mailto:info@richmondrockets.org">info@richmondrockets.org</a></p>
  `,
  buttons: [
    { label: 'Subscribe to our mailing list', href: '/mailing-list/' },
    { label: 'Registration', href: '/documents/' },
  ],
};

/** "About the club" text and the affiliation logos beside it (homepage, under the welcome text). */
export const about = {
  html: `
    <p>Our club was founded in 2006 with the aim to provide training, coaching and social facilities for skaters and their families in the greater Richmond area of British Columbia, to allow speed skaters of all ages and abilities to develop, compete and enjoy the sport.</p>
    <p>The <em><strong>Richmond Rockets Speed Skating Club</strong></em> is a registered club under <a href="http://www.speed-skating.bc.ca/content/home.asp">Speed Skating BC (SSBC)</a> which is in turn linked with <a href="http://www.speedskating.ca/home">Speed Skating Canada (SSC)</a>.</p>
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
  html: 'THANK YOU to our past sponsors for their support of our growing sport! <a href="/contact-us/">Contact us</a> for sponsorship opportunities.',
};

export const sponsorTiers: SponsorTier[] = [
  {
    level: 'gold',
    title: 'Gold Sponsors',
    sponsors: [
      {
        name: 'RBC',
        logo: '/wp/wp-content/uploads/2025/09/RBC-logo.jpg',
        href: 'https://www.rbc.com/our-impact/apply-for-funding/index.html',
        featured: true,
      },
      {
        name: 'Houle Electric',
        logo: '/wp/wp-content/uploads/2017/02/HouleElectric.png',
        href: 'http://www.houle.ca/',
      },
      {
        name: 'OpenRoad Hyundai',
        logo: '/wp/wp-content/uploads/2017/02/Open-Road-Hyundai-scaled.jpg',
        href: 'http://openroadhyundai.ca/',
      },
      {
        name: 'Herbaland',
        logo: '/wp/wp-content/uploads/2017/03/herbaland720.png',
        href: 'https://www.herbaland.ca',
      },
      {
        name: 'Geneer',
        logo: '/wp/wp-content/uploads/2018/01/logo-geneer.jpg',
        href: 'http://www.geneer.ca',
      },
    ],
  },
  {
    level: 'silver',
    title: 'Silver Sponsors',
    sponsors: [
      {
        name: 'Bau Studio',
        logo: '/wp/wp-content/uploads/2018/01/logo-bau.jpg',
        href: 'http://baustudio.ca',
      },
      { name: 'P4', logo: '/wp/wp-content/uploads/2018/01/logo-p4.jpg' },
    ],
  },
  {
    level: 'bronze',
    title: 'Bronze',
    sponsors: [
      {
        name: 'Craven Huston Powers Architects',
        logo: '/wp/wp-content/uploads/2017/02/CravenHustonPower.jpg',
        href: 'http://chparchitects.com/',
      },
      {
        name: 'Heritage Office Furnishings',
        logo: '/wp/wp-content/uploads/2017/02/Heritage-Office-Furniture.jpg',
        href: 'http://www.heritageoffice.com/',
      },
    ],
  },
  {
    level: 'merit',
    title: 'Merit Recognition',
    sponsors: [
      {
        name: 'Booster Juice',
        logo: '/wp/wp-content/uploads/2018/01/logo-booster-juice.jpg',
        href: 'https://boosterjuice.com/',
      },
      {
        name: 'Starbucks',
        logo: '/wp/wp-content/uploads/2017/02/Starbucks.jpg',
        href: 'https://www.starbucks.ca/',
      },
    ],
  },
];
