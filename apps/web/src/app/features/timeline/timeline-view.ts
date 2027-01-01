import {
  type Specialty,
  specialtySchema,
  type TimelineDocumentDto,
  type TimelineItemDto,
} from '@consilium/shared';

/** What a chip stands for: a specialty, or the symptom diary. */
export type TimelineFilter = Specialty | 'symptoms';

/** Documents without a known specialty are listed under "other". */
export function specialtyOf(item: TimelineDocumentDto): Specialty {
  return item.specialty ?? 'other';
}

const filterOf = (item: TimelineItemDto): TimelineFilter =>
  item.kind === 'symptom' ? 'symptoms' : specialtyOf(item);

/** The URL is user input: anything unknown means no filter. */
export function parseFilter(value: string | undefined): TimelineFilter | null {
  if (value === 'symptoms') return value;
  const parsed = specialtySchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Chips in the order of the newest entry; the chosen one always shows. */
export function filterChips(
  items: readonly TimelineItemDto[],
  selected: TimelineFilter | null,
): { filter: TimelineFilter; count: number }[] {
  const counts = new Map<TimelineFilter, number>();
  for (const item of items) {
    const filter = filterOf(item);
    counts.set(filter, (counts.get(filter) ?? 0) + 1);
  }
  if (selected && !counts.has(selected)) counts.set(selected, 0);
  return [...counts].map(([filter, count]) => ({ filter, count }));
}

export type DatedItem = TimelineItemDto & { date: string };

export interface TimelineYear {
  year: string;
  items: DatedItem[];
}

/** Years in the order of the items (newest first), and what has no date. */
export function groupTimeline(
  items: readonly TimelineItemDto[],
  selected: TimelineFilter | null,
): { years: TimelineYear[]; undated: TimelineDocumentDto[] } {
  const years: TimelineYear[] = [];
  const undated: TimelineDocumentDto[] = [];
  for (const item of items) {
    if (selected && filterOf(item) !== selected) continue;
    const { date } = item;
    if (date === null) {
      if (item.kind === 'document') undated.push(item);
      continue;
    }
    const dated = { ...item, date };
    const year = date.slice(0, 4);
    const last = years.at(-1);
    if (last?.year === year) last.items.push(dated);
    else years.push({ year, items: [dated] });
  }
  return { years, undated };
}
