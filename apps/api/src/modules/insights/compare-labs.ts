import { type LabChange, labChangeReasons } from '@consilium/shared';
import type { NumericLab } from '../labs/labs.repository';
import { nameOf } from '../labs/labs.service';

/** A change smaller than this is left to the trend page. */
const BIG_CHANGE = 0.2;
/** Three values moving one way count from this much in all. */
const STEADY_CHANGE = 0.1;
const MAX_CHANGES = 6;

type Dated = NumericLab & { date: string; result: { valueNum: number } };

const isDated = (row: NumericLab): row is Dated =>
  row.date !== null && row.result.valueNum !== null;
const outside = ({ result }: NumericLab) =>
  result.flag !== null && result.flag !== 'normal';
const share = (from: number, to: number) =>
  from === 0 ? 0 : Math.abs(to - from) / Math.abs(from);

/**
 * What a document changed compared with the values before it. `rows` are all
 * numeric values of the user, oldest first. Uncertain readings are left out:
 * a misread digit must not look like a change of health.
 * `onlyIfNewest` skips values that a later document already replaced.
 */
export function compareLabs(
  rows: readonly NumericLab[],
  documentId: string,
  { onlyIfNewest }: { onlyIfNewest: boolean },
): LabChange[] {
  const usable = rows
    .filter(isDated)
    .filter(({ result }) => result.confidence !== 'low');
  const changes = new Map<string, LabChange>();
  for (const row of usable) {
    const { analyteKey } = row.result;
    if (row.result.documentId !== documentId || changes.has(analyteKey)) {
      continue;
    }
    const same = usable.filter(
      ({ result }) =>
        result.analyteKey === analyteKey && result.unit === row.result.unit,
    );
    if (onlyIfNewest && same.some(({ date }) => date > row.date)) continue;
    const earlier = same.filter(({ date }) => date < row.date);
    const previous = earlier.at(-1);
    if (!previous) continue;
    const reason = reasonOf(row, previous, earlier.at(-2));
    if (!reason) continue;
    changes.set(analyteKey, {
      key: analyteKey,
      name: nameOf(row),
      unit: row.result.unit,
      from: previous.result.valueNum,
      to: row.result.valueNum,
      fromDate: previous.date,
      flag: row.result.flag,
      reason,
      page: row.result.pageNo,
    });
  }
  const list = [...changes.values()].sort(
    (a, b) =>
      labChangeReasons.indexOf(a.reason) - labChangeReasons.indexOf(b.reason),
  );
  // What was outside and stays there is no news on its own.
  return list.some(({ reason }) => reason !== 'still_outside')
    ? list.slice(0, MAX_CHANGES)
    : [];
}

function reasonOf(
  row: Dated,
  previous: Dated,
  beforeThat: Dated | undefined,
): LabChange['reason'] | null {
  const from = previous.result.valueNum;
  const to = row.result.valueNum;
  if (outside(row) && !outside(previous)) return 'left_range';
  if (!outside(row) && outside(previous)) return 'back_in_range';
  if (share(from, to) >= BIG_CHANGE) return 'big_change';
  if (beforeThat) {
    const first = beforeThat.result.valueNum;
    const oneWay = (first < from && from < to) || (first > from && from > to);
    if (oneWay && share(first, to) >= STEADY_CHANGE) return 'steady';
  }
  return outside(row) ? 'still_outside' : null;
}
