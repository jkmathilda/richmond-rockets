/** Dates, times and small rules shared by the admin pages. */
import type { Opportunity, PublishStatus, Shift, ShiftCount } from '../club/types';

const CLUB_TIME_ZONE = 'America/Vancouver';

/** Today in Richmond as YYYY-MM-DD. */
export function today(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: CLUB_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// Plain dates are handled in UTC throughout, so they never shift by a day.
const asUtc = (date: string) => new Date(`${date}T00:00:00Z`);

export function addDays(date: string, days: number): string {
  const d = asUtc(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = asUtc(date);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(date);
}

/** "Tue, Jan 12, 2027" */
export function formatDate(date: string, style: 'short' | 'long' = 'short'): string {
  if (!isDate(date)) return '';
  const part = style;
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', weekday: part, year: 'numeric', month: part, day: 'numeric' })
    .format(asUtc(date)).replace(/\./g, '');
}

export function weekday(date: string): number {
  return asUtc(date).getUTCDay();
}

/** "16:25" -> "4:25 PM" */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return '';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: CLUB_TIME_ZONE, month: 'short', day: 'numeric', year: 'numeric' })
    .format(d).replace(/\./g, '');
}

/** "Tue, Jan 12, 2027, 4:25 PM to 5:45 PM" */
export function shiftWhen(shift: Shift): string {
  const times = [shift.start, shift.end].filter(Boolean).map(formatTime).join(' to ');
  return [shift.date ? formatDate(shift.date) : 'Flexible dates', times].filter(Boolean).join(', ');
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Totals over all shifts. Extra people on one shift do not hide a gap on another. */
export function totals(o: Opportunity, counts: Record<string, ShiftCount>) {
  const sum = { needed: 0, open: 0, waitlist: 0 };
  for (const s of o.shifts) {
    const c = counts[s.id];
    sum.needed += s.needed;
    sum.open += c?.open ?? s.needed;
    sum.waitlist += c?.waitlist ?? 0;
  }
  return sum;
}

/** Hours between two times, rounded up to the half hour; null if they do not make sense. */
export function hoursBetween(start: string, end: string): number | null {
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  if (!start || !end || end <= start) return null;
  return Math.ceil((minutes(end) - minutes(start)) / 30) / 2;
}

export const opportunityStatus: Record<PublishStatus, { label: string; tone: string }> = {
  draft: { label: 'Draft', tone: 'draft' },
  published: { label: 'Open', tone: 'live' },
  closed: { label: 'Closed', tone: 'closed' },
};

export const newsletterStatus: Record<PublishStatus, { label: string; tone: string }> = {
  draft: { label: 'Draft', tone: 'draft' },
  published: { label: 'Published', tone: 'live' },
  closed: { label: 'Closed', tone: 'closed' },
};

/** First free web address: "club-meet", then "club-meet-2", ... */
export function freeSlug(base: string, taken: string[]): string {
  if (!base || !taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}
