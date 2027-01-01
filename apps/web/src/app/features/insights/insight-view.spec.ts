import type { LabChange, LabInsightDto } from '@consilium/shared';
import { changeNote, news, worthShowing } from './insight-view';

const change = (more: Partial<LabChange>): LabChange => ({
  key: 'ferritin',
  name: { hu: 'Ferritin', en: 'Ferritin' },
  unit: 'µg/l',
  from: 20,
  to: 10,
  fromDate: '2026-03-10',
  flag: 'low',
  reason: 'left_range',
  page: 1,
  ...more,
});
const insight = (...changes: LabChange[]) => ({ changes }) as LabInsightDto;

describe('insight view', () => {
  it.each([
    [{}, 'left_range_low'],
    [{ to: 200, flag: 'high' }, 'left_range_high'],
    [{ flag: 'abnormal' }, 'left_range_abnormal'],
    [{ reason: 'steady' }, 'steady_down'],
    [{ reason: 'steady', to: 30 }, 'steady_up'],
    [{ reason: 'still_outside' }, 'still_outside'],
  ] as const)('words %o as %s', (more, key) => {
    expect(changeNote(change(more)).key).toBe(`insights.note.${key}`);
  });

  it('says how big a big change is', () => {
    expect(changeNote(change({ reason: 'big_change', to: 13 }))).toEqual({
      key: 'insights.note.big_change_down',
      params: { percent: 35 },
    });
  });

  it('tells news from what only stayed the same', () => {
    const old = change({ reason: 'still_outside' });
    expect(news(insight(change({}), old))).toHaveLength(1);
    const back = change({ reason: 'back_in_range' });
    expect(worthShowing(insight(back))).toBe(false);
    expect(worthShowing(insight(back, change({})))).toBe(true);
  });
});
