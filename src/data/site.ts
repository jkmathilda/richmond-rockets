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
  logo: {
    src: '/wp/wp-content/uploads/2017/02/Final-logo-Transparent-Background.png',
    width: 1012,
    height: 1091,
  },
  /** How many posts per page on /news/ and category lists. */
  postsPerPage: 10,
  /** How many posts per page in the "Rocket News" grid on the homepage. */
  homePostsPerPage: 9,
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
