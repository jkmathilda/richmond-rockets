/**
 * Site-wide settings: club name, navigation menus, footer links, social links.
 *
 * This is the file to edit when a menu entry needs to be added, renamed or
 * removed. Links to pages on this site start and end with a slash
 * (for example '/practices/'). Links to other websites are full URLs.
 */

export interface NavItem {
  label: string;
  href: string;
  /** Optional dropdown entries shown under this item. */
  children?: NavItem[];
}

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

/** Menu to the left of the logo. */
export const navLeft: NavItem[] = [
  {
    label: 'Home',
    href: '/',
    children: [
      { label: 'Contact Us', href: '/contact-us/' },
      { label: 'News', href: '/news/' },
      { label: 'Board Members', href: '/board-members/' },
    ],
  },
  {
    label: 'Membership',
    // The live site linked this to a retired page; Registration & Documents is the closest match.
    href: '/documents/',
    children: [
      { label: 'Registration & Documents', href: '/documents/' },
      { label: 'Communicable Disease Response Plan', href: '/safety-plan/' },
      { label: 'Athlete Code of Conduct', href: '/athlete-code-of-conduct/' },
      { label: 'COVID-19 Health Declaration', href: '/covid-19-health-declaration/' },
      { label: 'Equipment and Clothing', href: '/equipment-and-clothing/' },
      { label: 'Volunteer Opportunities', href: '/volunteer-opportunities/' },
      { label: 'Fees', href: '/membership-fees/' },
      { label: 'Newsletters', href: '/newsletters/' },
      { label: 'Links & Resources', href: '/links/' },
      { label: 'Sharpening Tutorial', href: '/speed-skate-sharpening-tutorial/' },
      { label: 'Equipment Store', href: '/store/' },
    ],
  },
  {
    label: 'Schedule',
    href: '/practices/',
    children: [
      { label: 'Practice Schedule', href: '/practices/' },
      { label: 'Competitions', href: '/competitions/' },
    ],
  },
];

/** Menu to the right of the logo. */
export const navRight: NavItem[] = [
  {
    label: 'Competitions',
    href: '/competitions/',
    children: [
      { label: 'Richmond Rockets Oval Challenge 2026', href: '/rroc2026/' },
      { label: 'BC Short Track Championships 2026', href: '/bcst2026/' },
    ],
  },
  { label: 'Contact Us', href: '/contact-us/' },
  { label: 'News', href: '/news/' },
];

/** Text links in the red bar at the very top (shown after the social icons). */
export const topBarLinks: NavItem[] = [{ label: 'Store', href: '/store/' }];

/** Social icons in the red bar at the very top. */
export const topBarSocial: SocialLink[] = [
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61569962138317',
    icon: 'facebook',
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/richmondrockets.speedskating/',
    icon: 'instagram',
  },
];

/** Quick links in the footer. */
export const footerLinks: NavItem[] = [
  { label: 'Club Membership', href: '/documents/' },
  { label: 'Practice Schedule', href: '/practices/' },
  { label: 'Registration & Documents', href: '/documents/' },
  { label: 'Contact Us', href: '/contact-us/' },
  { label: 'Links & Resources', href: '/links/' },
  { label: 'Speed Skate Sharpening Tutorial', href: '/speed-skate-sharpening-tutorial/' },
  { label: 'Withdrawal Policy', href: '/withdrawal-policy/' },
  { label: 'Athlete Code of Conduct', href: '/athlete-code-of-conduct/' },
  { label: 'Mailing List', href: '/mailing-list/' },
  { label: 'COVID-19 Health Declaration', href: '/covid-19-health-declaration/' },
];

/** "Follow Us" buttons in the footer. */
export const footerSocial: SocialLink[] = [
  { label: 'Facebook', href: 'https://www.facebook.com/RocketsSpeedSkating/', icon: 'facebook' },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/richmondrockets.speedskating/',
    icon: 'instagram',
  },
];
