import {
  type Specialty,
  specialtySchema,
  type TimelineDocumentDto,
} from '@consilium/shared';

/** Documents without a known specialty are listed under "other". */
export function specialtyOf(item: TimelineDocumentDto): Specialty {
  return item.specialty ?? 'other';
}

/** The URL is user input: anything unknown means no filter. */
export function parseSpecialty(value: string | undefined): Specialty | null {
  const parsed = specialtySchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Chips in the order of the newest document; the chosen one always shows. */
export function specialtyChips(
  items: readonly TimelineDocumentDto[],
  selected: Specialty | null,
): { specialty: Specialty; count: number }[] {
  const counts = new Map<Specialty, number>();
  for (const item of items) {
    const specialty = specialtyOf(item);
    counts.set(specialty, (counts.get(specialty) ?? 0) + 1);
  }
  if (selected && !counts.has(selected)) counts.set(selected, 0);
  return [...counts].map(([specialty, count]) => ({ specialty, count }));
}

export type DatedItem = TimelineDocumentDto & { date: string };

export interface TimelineYear {
  year: string;
  items: DatedItem[];
}

/** Years in the order of the items (newest first), and what has no date. */
export function groupTimeline(
  items: readonly TimelineDocumentDto[],
  specialty: Specialty | null,
): { years: TimelineYear[]; undated: TimelineDocumentDto[] } {
  const years: TimelineYear[] = [];
  const undated: TimelineDocumentDto[] = [];
  for (const item of items) {
    if (specialty && specialtyOf(item) !== specialty) continue;
    if (item.date === null) {
      undated.push(item);
      continue;
    }
    const dated = { ...item, date: item.date };
    const year = item.date.slice(0, 4);
    const last = years.at(-1);
    if (last?.year === year) last.items.push(dated);
    else years.push({ year, items: [dated] });
  }
  return { years, undated };
}
