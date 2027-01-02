import { TIME_ZONE } from '../conversations/day';

/** Wall-clock parts as they are written in a file. Month is 1-12. */
export interface LocalTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** False for 31 February and 25:00. */
export function isRealTime(t: LocalTime): boolean {
  const date = new Date(
    Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second),
  );
  return (
    date.getUTCFullYear() === t.year &&
    date.getUTCMonth() === t.month - 1 &&
    date.getUTCDate() === t.day &&
    date.getUTCHours() === t.hour &&
    date.getUTCMinutes() === t.minute
  );
}

const formats = new Map<string, Intl.DateTimeFormat>();

function offsetAt(utc: number, timeZone: string): number {
  let format = formats.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formats.set(timeZone, format);
  }
  const part = Object.fromEntries(
    format.formatToParts(utc).map(({ type, value }) => [type, Number(value)]),
  );
  return (
    Date.UTC(
      part['year'] ?? 0,
      (part['month'] ?? 1) - 1,
      part['day'],
      part['hour'],
      part['minute'],
      part['second'],
    ) - utc
  );
}

/** The instant a clock in the zone showed this time. */
export function zonedTime(t: LocalTime, timeZone: string): Date {
  const wall = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
  // Twice: the first guess may fall on the other side of a clock change.
  const guess = wall - offsetAt(wall, timeZone);
  return new Date(wall - offsetAt(guess, timeZone));
}

/** Midnight in Hungary at the start of a YYYY-MM-DD day. */
export function startOfDay(iso: string): Date {
  const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
  return zonedTime(
    { year, month, day, hour: 0, minute: 0, second: 0 },
    TIME_ZONE,
  );
}
