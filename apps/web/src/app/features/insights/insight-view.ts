import type { LabChange, LabInsightDto } from '@consilium/shared';

export interface Message {
  key: string;
  params: Record<string, string | number>;
}

/** What to say about one value; the numbers themselves are shown next to it. */
export function changeNote({ reason, from, to, flag }: LabChange): Message {
  const way = to > from ? 'up' : 'down';
  switch (reason) {
    case 'left_range':
      return {
        key: `insights.note.left_range_${flag === 'low' || flag === 'high' ? flag : 'abnormal'}`,
        params: {},
      };
    case 'big_change':
      return {
        key: `insights.note.big_change_${way}`,
        params: { percent: Math.round((Math.abs(to - from) / from) * 100) },
      };
    case 'steady':
      return { key: `insights.note.steady_${way}`, params: {} };
    default:
      return { key: `insights.note.${reason}`, params: {} };
  }
}

/** The values that are news; the rest is only shown along with them. */
export function news({ changes }: LabInsightDto): LabChange[] {
  return changes.filter(({ reason }) => reason !== 'still_outside');
}

/** Everything that came back into the range needs no visit. */
export function worthShowing({ changes }: LabInsightDto): boolean {
  return changes.some(({ reason }) => reason !== 'back_in_range');
}
