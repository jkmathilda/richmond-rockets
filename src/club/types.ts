/**
 * Data model shared by the volunteer pages (/volunteering/opportunities/) and the admin (/admin/).
 * The planned database tables use the same names and fields; see docs/volunteer-admin-plan.md.
 */

export type OpportunityCategory = 'practice' | 'meet' | 'event' | 'club';
export type PublishStatus = 'draft' | 'published' | 'closed';

export const categoryLabels: Record<OpportunityCategory, string> = {
  practice: 'Practices',
  meet: 'Meets',
  event: 'Events',
  club: 'Running the club',
};

/** One time slot (or task) people sign up for. An opportunity has at least one. */
export interface Shift {
  id: string;
  label: string;
  /** YYYY-MM-DD; empty for flexible or season-long work. */
  date: string;
  /** HH:MM, 24-hour; may be empty. */
  start: string;
  end: string;
  /** How many volunteers are needed. */
  needed: number;
  /** Volunteer hours credited to the family. */
  creditHours: number;
}

export interface Opportunity {
  id: string;
  slug: string;
  title: string;
  category: OpportunityCategory;
  /** One sentence for the list. */
  summary: string;
  /** Plain text; blank lines separate paragraphs. */
  description: string;
  location: string;
  /** e.g. "Minimum age 16". */
  requirements: string[];
  shifts: Shift[];
  status: PublishStatus;
}

export type SignupStatus = 'confirmed' | 'waitlist' | 'cancelled';

/** Personal information: only admins may ever read these. */
export interface Signup {
  id: string;
  opportunityId: string;
  shiftId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** Whose family the hours are credited to; may be empty. */
  skaterName: string;
  /** SSBC volunteer membership, needed for insurance. */
  membership: 'yes' | 'no' | 'unsure';
  notes: string;
  status: SignupStatus;
  /** Set by an admin after the shift. */
  attended: boolean;
  createdAt: string;
}

export type SignupInput = Omit<Signup, 'id' | 'status' | 'attended' | 'createdAt'>;

/** Public counts for one shift: no names. */
export interface ShiftCount {
  needed: number;
  filled: number;
  open: number;
  waitlist: number;
}

/** Answers to "How well does the skater skate now?" on the Skater Intake Form. */
export const skatingLevels = {
  none: 'Has not skated before',
  basic: 'Can skate forward without holding on',
  confident: 'Skates well (for example hockey, figure skating or lessons)',
  speed: 'Has done speed skating before',
};

/** Where a new skater is on the way to a trial. */
export const intakeStatuses = {
  waiting: 'Waiting',
  invited: 'Invited to a trial',
  joined: 'Joined the club',
  closed: 'Not continuing',
};
export type IntakeStatus = keyof typeof intakeStatuses;

/** One Skater Intake Form. Personal information, often a child's: only admins may ever read these. */
export interface Intake {
  id: string;
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  birthDate: string;
  shoeSize: string;
  skating: keyof typeof skatingLevels;
  /** The parent or guardian of a skater under 19. */
  contactName: string;
  email: string;
  phone: string;
  notes: string;
  status: IntakeStatus;
  createdAt: string;
}

export type IntakeInput = Omit<Intake, 'id' | 'status' | 'createdAt'>;

/** Newsletters are blocks, not free HTML, so every one gets the same width and style. */
export type NewsletterBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'image'; src: string; alt: string; caption: string };

export interface Newsletter {
  id: string;
  slug: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  excerpt: string;
  blocks: NewsletterBlock[];
  status: PublishStatus;
}

export interface ScheduleRow {
  group: string;
  tuesday: string;
  thursday: string;
  sunday: string;
}

export interface SchedulePeriod {
  id: string;
  name: string;
  rows: ScheduleRow[];
}

export interface Schedule {
  season: string;
  /** YYYY-MM-DD dates without practice. */
  noRunDates: string[];
  periods: SchedulePeriod[];
  notes: string;
}

export interface ClubData {
  opportunities: Opportunity[];
  signups: Signup[];
  intakes: Intake[];
  newsletters: Newsletter[];
  schedule: Schedule;
}
