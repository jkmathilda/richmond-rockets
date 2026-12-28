/**
 * The confirmation email a volunteer receives after signing up (plain text).
 * The preview shows it on screen; the backend can send the same text.
 */
import { formatHours, formatWhen } from './shifts';
import type { Opportunity, Shift, Signup } from './types';

export interface Email {
  to: string;
  subject: string;
  text: string;
}

const siteUrl = 'https://www.richmondrockets.org';

export function confirmationEmail(signup: Signup, opportunity: Opportunity, shift: Shift): Email {
  const waitlisted = signup.status === 'waitlist';
  const when = formatWhen(shift, true);
  const lines = [
    `Hi ${signup.firstName},`,
    '',
    waitlisted
      ? 'Thank you for offering to help. This shift is full, so you are on the waitlist. Please do not come unless we tell you that a spot has opened.'
      : 'Thank you for volunteering. Your spot is confirmed.',
    '',
    `What: ${opportunity.title}, ${shift.label}`,
    `When: ${when}`,
    `Where: ${opportunity.location}`,
    `Credit: ${formatHours(shift.creditHours)}${signup.skaterName ? ` for ${signup.skaterName}` : ''}`,
  ];
  if (opportunity.requirements.length > 0) {
    lines.push('', 'Please note:', ...opportunity.requirements.map((r) => `- ${r}`));
  }
  if (signup.membership !== 'yes') {
    lines.push(
      '',
      'Insurance: every volunteer needs a Speed Skating BC (SSBC) volunteer membership. If you do not have one, or are not sure, please contact us before your shift.',
    );
  }
  lines.push(
    '',
    `Plans changed? Please tell us as early as you can, so someone else can take the spot: ${siteUrl}/contact-us/`,
    '',
    'Richmond Rockets Speed Skating Club',
  );
  return {
    to: signup.email,
    subject: `${waitlisted ? 'Waitlist' : 'Confirmed'}: ${opportunity.title}, ${formatWhen(shift)}`,
    text: lines.join('\n'),
  };
}
