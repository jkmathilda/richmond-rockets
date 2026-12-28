/**
 * PREVIEW data store: everything lives in this browser's localStorage. Nothing is sent
 * anywhere, no email goes out, and there is no real login.
 *
 * Pages use only the functions exported here. They are async so the real database can
 * replace the insides of this file without changing any page.
 */
import { schedule as siteSchedule } from '../data/schedule';
import { sampleData } from './sample';
import { vancouverNow } from './shifts';
import type { ClubData, Intake, IntakeInput, IntakeStatus, Newsletter, Opportunity, Schedule, ShiftCount, Signup, SignupInput } from './types';

const KEY = 'rr-club-preview-v2';
const ADMIN_KEY = 'rr-admin-preview-2';
/** SHA-256 of the temporary login (email, new line, password), so the email is not readable in the page. Not real security. */
const ADMIN_LOGIN_HASH = '71a2bc267e2631f241a302ba8ab84fc5020b4a026c9e3c0fd768feb0baca2996';

export const isPreview = true;

/** `code` lets a form show the message next to the right field. */
export class StoreError extends Error {
  constructor(public code: 'duplicate' | 'closed' | 'not-found' | 'invalid', message: string) {
    super(message);
  }
}

function read(): ClubData {
  try {
    const raw = localStorage.getItem(KEY);
    // The samples fill in lists that did not exist yet when this browser last saved.
    if (raw) return { ...structuredClone(sampleData), ...(JSON.parse(raw) as Partial<ClubData>) };
  } catch {
    // Unreadable or blocked storage: fall back to the samples.
  }
  return structuredClone(sampleData);
}

function write(data: ClubData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function newId(): string {
  return crypto.randomUUID();
}

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function count(data: ClubData, shiftId: string, needed: number): ShiftCount {
  const here = data.signups.filter((s) => s.shiftId === shiftId);
  const filled = here.filter((s) => s.status === 'confirmed').length;
  const waitlist = here.filter((s) => s.status === 'waitlist').length;
  return { needed, filled, open: Math.max(0, needed - filled), waitlist };
}

/**
 * Gives open spots to the waitlist, longest wait first, and returns who moved up. Not on the
 * day of the shift: a message could be missed, so the coordinator phones people instead.
 */
function promoteWaitlist(data: ClubData, shiftId: string): Signup[] {
  const shift = data.opportunities.flatMap((o) => o.shifts).find((s) => s.id === shiftId);
  if (!shift || (shift.date && shift.date <= vancouverNow().slice(0, 10))) return [];
  const next = data.signups
    .filter((s) => s.shiftId === shiftId && s.status === 'waitlist')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, count(data, shift.id, shift.needed).open);
  for (const s of next) s.status = 'confirmed';
  return next;
}

/* ---------- Public ---------- */

/** The schedule if it was changed in the admin in this browser; otherwise null. */
export async function editedSchedule(): Promise<Schedule | null> {
  const { schedule } = read();
  return JSON.stringify(schedule) === JSON.stringify(siteSchedule) ? null : schedule;
}

export async function listOpenOpportunities(): Promise<Opportunity[]> {
  return read().opportunities.filter((o) => o.status === 'published');
}

/** Published or closed opportunities; drafts are not found. */
export async function getOpportunity(slug: string): Promise<Opportunity | null> {
  return read().opportunities.find((o) => o.slug === slug && o.status !== 'draft') ?? null;
}

/** Counts for every shift, by shift id. */
export async function shiftCounts(): Promise<Record<string, ShiftCount>> {
  const data = read();
  const out: Record<string, ShiftCount> = {};
  for (const o of data.opportunities) for (const s of o.shifts) out[s.id] = count(data, s.id, s.needed);
  return out;
}

/** Signs someone up. If the shift is full they join the waitlist (see `status` in the result). */
export async function signUp(input: SignupInput): Promise<Signup> {
  const data = read();
  const opp = data.opportunities.find((o) => o.id === input.opportunityId);
  const shift = opp?.shifts.find((s) => s.id === input.shiftId);
  if (!opp || !shift) throw new StoreError('not-found', 'This volunteer spot no longer exists.');
  if (opp.status !== 'published') throw new StoreError('closed', 'Sign-up for this opportunity is closed.');
  const email = input.email.trim().toLowerCase();
  if (!input.firstName.trim() || !input.lastName.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new StoreError('invalid', 'Please enter your name and a valid email address.');
  }
  if (data.signups.some((s) => s.shiftId === shift.id && s.email === email && s.status !== 'cancelled')) {
    throw new StoreError('duplicate', 'This email address is already signed up for this shift.');
  }
  const signup: Signup = {
    ...input,
    email,
    id: newId(),
    status: count(data, shift.id, shift.needed).open > 0 ? 'confirmed' : 'waitlist',
    attended: false,
    createdAt: new Date().toISOString(),
  };
  data.signups.push(signup);
  write(data);
  return signup;
}

/** Puts a new skater on the trial waitlist (the Skater Intake Form). */
export async function submitIntake(input: IntakeInput): Promise<Intake> {
  const data = read();
  const email = input.email.trim().toLowerCase();
  if (!input.firstName.trim() || !input.lastName.trim() || !input.birthDate || !input.contactName.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new StoreError('invalid', 'Please fill in the names, the date of birth and a valid email address.');
  }
  const who = (x: IntakeInput) => [x.firstName, x.lastName, x.birthDate, x.email].map((t) => t.trim().toLowerCase()).join('|');
  if (data.intakes.some((x) => who(x) === who(input) && (x.status === 'waiting' || x.status === 'invited'))) {
    throw new StoreError('duplicate', 'We already have a form for this skater. You do not need to send it again.');
  }
  const intake: Intake = { ...input, email, id: newId(), status: 'waiting', createdAt: new Date().toISOString() };
  data.intakes.push(intake);
  write(data);
  return intake;
}

/* ---------- Admin ---------- */

/** Preview only: a flag in this browser tab, NOT security. */
export async function adminSignIn(email: string, password: string): Promise<boolean> {
  const name = email.trim().toLowerCase();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${name}\n${password.trim().toLowerCase()}`));
  const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  if (hash !== ADMIN_LOGIN_HASH) return false;
  sessionStorage.setItem(ADMIN_KEY, name);
  return true;
}
export async function adminSignOut(): Promise<void> {
  sessionStorage.removeItem(ADMIN_KEY);
}
export async function currentAdmin(): Promise<string | null> {
  return sessionStorage.getItem(ADMIN_KEY);
}

export async function adminData(): Promise<ClubData> {
  return read();
}

function upsert<T extends { id: string; slug: string }>(list: T[], item: T): void {
  if (!item.slug) throw new StoreError('invalid', 'A title is required.');
  if (list.some((x) => x.slug === item.slug && x.id !== item.id)) {
    throw new StoreError('duplicate', 'Another item already uses this web address.');
  }
  const i = list.findIndex((x) => x.id === item.id);
  if (i < 0) list.unshift(item);
  else list[i] = item;
}

export async function saveOpportunity(item: Opportunity): Promise<void> {
  const data = read();
  const kept = new Set(item.shifts.map((s) => s.id));
  if (data.signups.some((s) => s.opportunityId === item.id && s.status !== 'cancelled' && !kept.has(s.shiftId))) {
    throw new StoreError('invalid', 'A shift with sign-ups cannot be removed. Cancel its sign-ups first.');
  }
  upsert(data.opportunities, item);
  for (const s of item.shifts) promoteWaitlist(data, s.id); // more people may be needed now
  write(data);
}

export async function saveNewsletter(item: Newsletter): Promise<void> {
  const data = read();
  upsert(data.newsletters, item);
  write(data);
}

export async function saveSchedule(schedule: Schedule): Promise<void> {
  write({ ...read(), schedule });
}

/** Returns the people who moved up from the waitlist because of a cancellation. */
export async function updateSignup(id: string, change: Partial<Pick<Signup, 'status' | 'attended'>>): Promise<Signup[]> {
  const data = read();
  const s = data.signups.find((x) => x.id === id);
  if (!s) throw new StoreError('not-found', 'Sign-up not found.');
  Object.assign(s, change);
  const promoted = change.status === 'cancelled' ? promoteWaitlist(data, s.shiftId) : [];
  write(data);
  return promoted;
}

export async function setIntakeStatus(id: string, status: IntakeStatus): Promise<void> {
  const data = read();
  const intake = data.intakes.find((x) => x.id === id);
  if (!intake) throw new StoreError('not-found', 'Form not found.');
  intake.status = status;
  write(data);
}

export async function removeIntake(id: string): Promise<void> {
  const data = read();
  write({ ...data, intakes: data.intakes.filter((x) => x.id !== id) });
}

export async function resetPreview(): Promise<void> {
  localStorage.removeItem(KEY);
}
