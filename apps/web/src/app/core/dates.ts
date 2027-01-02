import { DEMO_NOW } from '@consilium/shared';

let demo = false;

/** The demo stands still on one day (DEMO_NOW); the API does the same. */
export function setDemoTime(on: boolean): void {
  demo = on;
}

/** The present, for everything the user sees. */
export const currentTime = (): Date => new Date(demo ? DEMO_NOW : Date.now());

/** Today in the user's time zone, YYYY-MM-DD. */
export function localToday(now = currentTime()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Calendar days from one date to another; negative for the past. */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );
}

/** YYYY-MM-DD, some days later or earlier. */
export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
