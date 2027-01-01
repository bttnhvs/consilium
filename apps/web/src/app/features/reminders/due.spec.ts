import type { ReminderDto } from '@consilium/shared';
import { dueMessage, groupOpen } from './due';

const today = '2026-11-18';

describe('when a reminder is due', () => {
  it.each([
    ['2026-11-15', 'late', 3, true],
    ['2026-11-18', 'today', 0, false],
    ['2026-11-19', 'tomorrow', 0, false],
    ['2026-12-03', 'days', 15, false],
    ['2027-02-18', 'months', 3, false],
    ['2027-11-18', 'months', 12, false],
  ] as const)('%s is %s', (dueOn, key, n, late) => {
    expect(dueMessage(dueOn, today)).toEqual({
      key: `reminders.due.${key}`,
      n,
      late,
    });
  });

  it('groups by the next 30 days', () => {
    const item = (dueOn: string) => ({ dueOn }) as ReminderDto;
    const { soon, later } = groupOpen(
      [item('2026-11-01'), item('2026-12-18'), item('2026-12-19')],
      today,
    );
    expect(soon.map((r) => r.dueOn)).toEqual(['2026-11-01', '2026-12-18']);
    expect(later).toHaveLength(1);
  });
});
