/**
 * The practice schedule: the ONE place its times are written down. Shown on
 * /practices/ and /programs/#practice-schedule by src/components/PracticeSchedule.astro, and it is
 * what the admin (/admin/schedule/) starts from. Once the database is in, the admin replaces this file.
 *
 * Copied from the imported /practices/ page (2026-27).
 */
import type { Schedule } from '../club/types';

const group1 = 'Group 1: Beginner / Development*';
const group2 = 'Group 2: Advanced*';
const tuesday1 = 'On-ice 4:45-5:45 PM\nDryland 7:00-8:00 PM';
const thursday1 = 'On-ice 4:30-5:30 PM\nDryland 6:45-7:45 PM';
const advanced = {
  group: group2,
  tuesday: 'On-ice 5:45-6:45 PM\nDryland 7:00-8:00 PM',
  thursday: 'On-ice 5:30-6:30 PM\nDryland 6:45-7:45 PM',
  sunday: 'Dryland 1:15-2:15 PM\nOn-ice 2:30-4:00 PM',
};

export const schedule: Schedule = {
  season: 'Fall/Winter 2026-2027',
  noRunDates: ['2026-10-25', '2026-11-08', '2027-03-28'],
  periods: [
    {
      id: 'fall-winter',
      name: 'Fall / Winter (Sep 3 - Mar 10)',
      rows: [{ group: group1, tuesday: tuesday1, thursday: thursday1, sunday: 'On-ice 4:00-5:00 PM\nNo dryland' }, advanced],
    },
    {
      id: 'spring-break',
      name: 'Spring Break (March 15-30)',
      rows: [
        { group: group1, tuesday: tuesday1, thursday: thursday1, sunday: 'On-ice 4:00-5:00 PM\nSelf warm-up, no dryland' },
        { ...advanced },
      ],
    },
  ],
  notes: `Spring Season Program 2027: to be confirmed.

*Group 1 skaters must have minimal fundamental skating skills. Coaches assess these during Try Speed Skating sessions.

For all skaters, the club decides the final placement in Group 1 or Group 2 after the coach assessment. Skaters may not choose or register for a group the coach(es) did not recommend.

Placement may change during the season if the coach(es) require or recommend it.`,
};
