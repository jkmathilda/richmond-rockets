/** Builds an iCalendar (.ics) file for one volunteer shift. */
import type { Opportunity, Shift } from './types';

const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

/** Lines may be at most 75 bytes; longer ones continue on the next line after a space. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  const lines: string[] = [];
  let current = '';
  for (const char of line) {
    if (bytes.encode(current + char).length > 75) {
      lines.push(current);
      current = ' ';
    }
    current += char;
  }
  return [...lines, current].join('\r\n');
}

/** Only shifts with a date and a start time can go in a calendar. */
export function canAddToCalendar(shift: Shift): boolean {
  return Boolean(shift.date && shift.start);
}

export function shiftCalendar(opportunity: Opportunity, shift: Shift, uid: string): string {
  const local = (time: string) => `${shift.date}T${time}:00`.replace(/[-:]/g, '');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const details = [opportunity.summary, ...opportunity.requirements.map((r) => `- ${r}`)].join('\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Richmond Rockets Speed Skating Club//Volunteering//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    // BC has had one offset all year since March 2026 (no more clock changes).
    'BEGIN:VTIMEZONE',
    'TZID:America/Vancouver',
    'BEGIN:STANDARD',
    'DTSTART:20260309T000000',
    'TZOFFSETFROM:-0700',
    'TZOFFSETTO:-0700',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    `UID:${uid}@richmondrockets.org`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=America/Vancouver:${local(shift.start)}`,
    ...(shift.end > shift.start ? [`DTEND;TZID=America/Vancouver:${local(shift.end)}`] : []),
    `SUMMARY:${escapeText(`Volunteer: ${opportunity.title} (${shift.label})`)}`,
    `LOCATION:${escapeText(opportunity.location)}`,
    `DESCRIPTION:${escapeText(details)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .map((line) => `${fold(line)}\r\n`)
    .join('');
}
