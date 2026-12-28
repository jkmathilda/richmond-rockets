/** Dates, times and wording for volunteer shifts, shared by the volunteer pages and the confirmation email. */
import type { Opportunity, Shift, ShiftCount } from './types';

/**
 * Now in Vancouver as "YYYY-MM-DDTHH:MM". BC stays on UTC-7 all year since March 2026; the
 * offset is fixed here because older browsers still "fall back" to UTC-8 in winter.
 */
export function vancouverNow(): string {
  return new Date(Date.now() - 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

/** A dated shift is over once its end (or start) time has passed; without times, once the day has passed. */
export function isPast(shift: Shift, now = vancouverNow()): boolean {
  return shift.date !== '' && `${shift.date}T${shift.end || shift.start || '24:00'}` <= now;
}

/** Soonest first; flexible work (no date) last. */
export function byDate(a: Shift, b: Shift): number {
  const key = (s: Shift) => (s.date ? `${s.date}T${s.start}` : '~');
  return key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0;
}

export function upcomingShifts(opportunity: Opportunity): Shift[] {
  const now = vancouverNow();
  return opportunity.shifts.filter((s) => !isPast(s, now)).sort(byDate);
}

/** "Tue, Jan 12", with the year when `long`: "Tuesday, January 12, 2027". */
export function formatDay(date: string, long = false): string {
  const [y, m, d] = date.split('-').map(Number);
  // Built and printed in UTC, so the calendar day never moves.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'UTC',
    weekday: long ? 'long' : 'short',
    month: long ? 'long' : 'short',
    day: 'numeric',
    ...(long && { year: 'numeric' }),
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "4:25 to 5:45 PM", "from 4:25 PM", or '' when there is no set time. */
export function formatTimes({ start, end }: Shift): string {
  const clock = (time: string) => {
    const [h, min] = time.split(':');
    return { text: `${Number(h) % 12 || 12}:${min}`, half: Number(h) < 12 ? 'AM' : 'PM' };
  };
  if (!start) return end ? `until ${clock(end).text} ${clock(end).half}` : '';
  const a = clock(start);
  if (!end) return `from ${a.text} ${a.half}`;
  const b = clock(end);
  return `${a.text}${a.half === b.half ? '' : ` ${a.half}`} to ${b.text} ${b.half}`;
}

/** Date and time in one line; flexible work says so. */
export function formatWhen(shift: Shift, long = false): string {
  if (!shift.date) return 'Flexible, no fixed date';
  return [formatDay(shift.date, long), formatTimes(shift)].filter(Boolean).join(', ');
}

export function formatHours(hours: number): string {
  return `${hours} volunteer ${hours === 1 ? 'hour' : 'hours'}`;
}

/** "3 of 8 still needed" or "Full (1 on the waitlist)". */
export function formatNeed(count: ShiftCount): string {
  if (count.open > 0) return `${count.open} of ${count.needed} still needed`;
  return count.waitlist > 0 ? `Full (${count.waitlist} on the waitlist)` : 'Full';
}
