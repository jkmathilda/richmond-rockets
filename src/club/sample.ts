/**
 * SAMPLE data for the preview: made-up opportunities, people, intake forms and newsletter. The schedule
 * is the real one, from src/data/schedule.ts. Delete this file when the
 * database goes in.
 */
import { schedule } from '../data/schedule';
import type { ClubData, Opportunity, Shift, Signup } from './types';

const shift = (id: string, label: string, date: string, start: string, end: string, needed: number, creditHours: number): Shift =>
  ({ id, label, date, start, end, needed, creditHours });

const oval = 'Richmond Olympic Oval';

const opportunities: Opportunity[] = [
  {
    id: 'opp-practice', slug: 'practice-helper-january', title: 'Practice Helper', category: 'practice',
    summary: 'Take attendance and help young skaters get ready for the ice.',
    description: 'Greet families, take attendance and help skaters with helmets, gloves and laces.\n\nNo skating experience is needed. Please arrive 20 minutes before the session.',
    location: oval, requirements: ['No experience needed'], status: 'published',
    shifts: [
      shift('sh-p1', 'Tuesday practice', '2027-01-12', '16:25', '17:45', 2, 1.5),
      shift('sh-p2', 'Thursday practice', '2027-01-14', '16:10', '17:30', 2, 1.5),
      shift('sh-p3', 'Sunday practice', '2027-01-17', '15:40', '17:00', 2, 1.5),
    ],
  },
  {
    id: 'opp-meet', slug: 'club-meet-officials', title: 'Club Meet: Timers and Place Judges', category: 'meet',
    summary: 'Time races and record finishing places beside a certified official.',
    description: 'Work in a small team at the finish line. A chief official guides you through the day.\n\nLunch is provided for full-day volunteers.',
    location: oval, requirements: ['Minimum age 16', 'Level 1 officials course', 'SSBC volunteer membership (for insurance)'], status: 'published',
    shifts: [
      shift('sh-m1', 'Morning', '2027-02-06', '08:00', '12:00', 8, 4),
      shift('sh-m2', 'Afternoon', '2027-02-06', '12:00', '16:00', 8, 4),
    ],
  },
  {
    id: 'opp-reg', slug: 'club-meet-registration-desk', title: 'Club Meet: Registration Desk', category: 'meet',
    summary: 'Check in skaters and hand out bibs on meet morning.',
    description: 'Welcome teams, check names off the list and hand out bibs and information.',
    location: oval, requirements: ['Minimum age 16'], status: 'published',
    shifts: [shift('sh-r1', 'Check-in', '2027-02-06', '07:00', '09:30', 2, 2.5)],
  },
  {
    id: 'opp-snack', slug: 'junior-coach-snacks', title: 'Junior Coach Snack Support', category: 'practice',
    summary: 'Bring a snack for the junior coaches who help on the ice.',
    description: 'Bring a simple nut-free snack for the junior coaches on one practice day.',
    location: oval, requirements: [], status: 'published',
    shifts: [
      shift('sh-s1', 'Snack for Sunday practice', '2027-01-10', '', '', 1, 1),
      shift('sh-s2', 'Snack for Sunday practice', '2027-01-24', '', '', 1, 1),
    ],
  },
  {
    id: 'opp-social', slug: 'season-wrap-up-social', title: 'Season Wrap-Up Social', category: 'event',
    summary: 'Set up, serve food and tidy after the end-of-season party.',
    description: 'Help set up tables, serve food or clean up afterwards. Families are welcome to volunteer together.',
    location: 'To be confirmed', requirements: [], status: 'published',
    shifts: [
      shift('sh-e1', 'Set-up', '2027-03-20', '16:00', '17:30', 4, 1.5),
      shift('sh-e2', 'Clean-up', '2027-03-20', '20:00', '21:00', 4, 1),
    ],
  },
  {
    id: 'opp-photo', slug: 'club-photographer', title: 'Club Photographer', category: 'club',
    summary: 'Take photos at practices and meets for the newsletter and website.',
    description: 'Use your own camera or phone. The schedule is flexible: agree dates with the volunteer coordinator.',
    location: 'Flexible', requirements: [], status: 'published',
    shifts: [shift('sh-c1', 'Season role, flexible times', '', '', '', 2, 6)],
  },
];

let n = 0;
const signup = (opportunityId: string, shiftId: string, status: Signup['status'] = 'confirmed'): Signup => {
  n += 1;
  return {
    id: `su-${n}`, opportunityId, shiftId, firstName: 'Sample', lastName: `Volunteer ${n}`,
    email: `sample${n}@example.com`, phone: '604-555-0100', skaterName: `Sample Skater ${n}`,
    membership: n % 3 === 0 ? 'unsure' : 'yes', notes: '', status, attended: false,
    createdAt: '2026-12-20T18:00:00.000Z',
  };
};

export const sampleData: ClubData = {
  opportunities,
  signups: [
    signup('opp-practice', 'sh-p1'), signup('opp-practice', 'sh-p1'), signup('opp-practice', 'sh-p2'),
    signup('opp-meet', 'sh-m1'), signup('opp-meet', 'sh-m1'), signup('opp-meet', 'sh-m1'), signup('opp-meet', 'sh-m2'),
    signup('opp-reg', 'sh-r1'), signup('opp-reg', 'sh-r1'), signup('opp-reg', 'sh-r1', 'waitlist'),
    signup('opp-snack', 'sh-s1'), signup('opp-social', 'sh-e1'),
  ],
  intakes: [
    {
      id: 'in-1', firstName: 'Sample', lastName: 'Skater A', birthDate: '2017-05-14', shoeSize: 'Youth 2', skating: 'basic',
      contactName: 'Sample Parent A', email: 'parent.a@example.com', phone: '604-555-0101', notes: '', status: 'waiting',
      createdAt: '2026-12-10T18:00:00.000Z',
    },
    {
      id: 'in-2', firstName: 'Sample', lastName: 'Skater B', birthDate: '2014-09-02', shoeSize: '', skating: 'confident',
      contactName: 'Sample Parent B', email: 'parent.b@example.com', phone: '604-555-0102', notes: 'Plays hockey.', status: 'invited',
      createdAt: '2026-12-04T18:00:00.000Z',
    },
  ],
  newsletters: [
    {
      id: 'nl-1', slug: 'sample-january-newsletter', title: 'Sample: January Newsletter', date: '2027-01-05',
      excerpt: 'A sample newsletter that shows the fixed layout.', status: 'draft',
      blocks: [
        { type: 'heading', text: 'Welcome back' },
        { type: 'paragraph', text: 'Practices start again this week. This is sample text.' },
        { type: 'list', items: ['Bring your helmet and gloves', 'Check the practice schedule'] },
      ],
    },
  ],
  schedule,
};
