import {
  SEARCH_QUERY_MAX_LENGTH,
  type SearchHitDto,
  type SearchQuery,
  type Specialty,
  specialtySchema,
} from '@consilium/shared';
import {
  FILTER_GROUPS,
  type FilterGroup,
  groupOf,
} from '../../core/documents/document-labels';

export const PERIODS = ['3m', '1y', '5y'] as const;
export type Period = (typeof PERIODS)[number];

const PERIOD_MONTHS: Record<Period, number> = { '3m': 3, '1y': 12, '5y': 60 };

/** The URL is user input: anything unknown counts as "not set". */
export function parseGroup(value: string | undefined): FilterGroup {
  return FILTER_GROUPS.find((group) => group === value) ?? 'all';
}

export function parsePeriod(value: string | undefined): Period | null {
  return PERIODS.find((period) => period === value) ?? null;
}

export function parseSpecialty(value: string | undefined): Specialty | null {
  const parsed = specialtySchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** First day of the period as YYYY-MM-DD, in the user's time zone. */
export function periodStart(period: Period, today: Date): string {
  const months = PERIOD_MONTHS[period];
  const start = new Date(today.getFullYear(), today.getMonth() - months, 1);
  // 31 May minus 3 months is the last day of February, not 3 March.
  const lastDay = new Date(
    start.getFullYear(),
    start.getMonth() + 1,
    0,
  ).getDate();
  const day = Math.min(today.getDate(), lastDay);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(day)}`;
}

/** The API query, or null when there is nothing to search for. */
export function toSearchQuery(
  q: string | undefined,
  specialty: Specialty | null,
  period: Period | null,
  today: Date,
): SearchQuery | null {
  const text = (q ?? '').trim().slice(0, SEARCH_QUERY_MAX_LENGTH);
  return text
    ? {
        q: text,
        ...(specialty && { specialty }),
        ...(period && { from: periodStart(period, today) }),
      }
    : null;
}

export function sameQuery(
  a: SearchQuery | null,
  b: SearchQuery | null,
): boolean {
  return a?.q === b?.q && a?.specialty === b?.specialty && a?.from === b?.from;
}

export interface GroupChip {
  group: FilterGroup;
  count: number;
}

/** Type chips: "all", the types that have a hit, and the selected one. */
export function groupChips(
  hits: readonly Pick<SearchHitDto, 'docType'>[],
  selected: FilterGroup,
): GroupChip[] {
  return FILTER_GROUPS.map((group) => ({
    group,
    count: inGroup(hits, group).length,
  })).filter(
    ({ group, count }) => count > 0 || group === 'all' || group === selected,
  );
}

export function inGroup<T extends Pick<SearchHitDto, 'docType'>>(
  hits: readonly T[],
  group: FilterGroup,
): T[] {
  return hits.filter(
    (hit) => group === 'all' || groupOf(hit.docType) === group,
  );
}
