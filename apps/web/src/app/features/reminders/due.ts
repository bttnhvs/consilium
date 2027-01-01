import type { ReminderDto } from '@consilium/shared';
import { daysBetween } from '../../core/dates';

const SOON_DAYS = 30;

/** i18n key and number for "3 nap múlva". */
export function dueMessage(
  dueOn: string,
  today: string,
): { key: string; n: number; late: boolean } {
  const days = daysBetween(today, dueOn);
  const message = (key: string, n = 0) => ({
    key: `reminders.due.${key}`,
    n,
    late: days < 0,
  });
  if (days < 0) return message('late', -days);
  if (days === 0) return message('today');
  if (days === 1) return message('tomorrow');
  return days < 60
    ? message('days', days)
    : message('months', Math.round(days / 30.4));
}

/** Overdue ones come first within the next 30 days. */
export function groupOpen(
  open: readonly ReminderDto[],
  today: string,
): { soon: ReminderDto[]; later: ReminderDto[] } {
  const isSoon = ({ dueOn }: ReminderDto) =>
    daysBetween(today, dueOn) <= SOON_DAYS;
  return {
    soon: open.filter(isSoon),
    later: open.filter((item) => !isSoon(item)),
  };
}
