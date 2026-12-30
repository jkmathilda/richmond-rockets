/**
 * Site-wide settings: club name, logo, list sizes and social links.
 *
 * The menu, the footer links and the seven site sections are NOT here: they
 * all come from src/data/outline.ts.
 */

export interface SocialLink {
  label: string;
  href: string;
  icon: 'facebook' | 'instagram';
}

export const site = {
  name: 'Richmond Rockets Speed Skating Club',
  shortName: 'Richmond Rockets',
  description:
    'The Richmond Rockets is a short track speed skating club based in Richmond, BC, Canada.',
  /**
   * Club logo ("Orbit"). Source files are in design/logos/v4/ (older logos: v4/previous/ and v3/; unused idea: v5/).
   * `logo` is the sideways version used in the header; `logoReverse` is the
   * same for dark backgrounds (the Menu); `logoStacked` is the tall version.
   */
  logo: { src: '/logo/orbit-horizontal.svg', width: 377.6, height: 116 },
  logoReverse: { src: '/logo/orbit-horizontal-reverse.svg', width: 377.6, height: 116 },
  logoStacked: { src: '/logo/orbit.svg', width: 1040, height: 820.7 },
  /** Picture shown when a page is shared on social media (must be PNG or JPG). */
  shareImage: '/logo/share.png',
  /** How many posts per page on /news/ and category lists. */
  postsPerPage: 10,
  /** How many of the latest posts to show under "Rocket News" on the homepage. */
  homePostsPerPage: 3,
};

/** Icons at the top right of the header, in this order (before the Menu button). */
export const headerSocial: SocialLink[] = [
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/richmondrockets.speedskating/',
    icon: 'instagram',
  },
  {
    // The club's current Facebook page (also listed on /contact-us/).
    label: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61569962138317',
    icon: 'facebook',
  },
];

/**
 * "Follow Us" buttons in the footer. Note: the old site's footer linked an older
 * Facebook page than its header did; both addresses are kept as they were.
 */
export const footerSocial: SocialLink[] = [
  { label: 'Facebook', href: 'https://www.facebook.com/RocketsSpeedSkating/', icon: 'facebook' },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/richmondrockets.speedskating/',
    icon: 'instagram',
  },
];
