import type {
  DocType,
  DocumentListItemDto,
  Specialty,
} from '@consilium/shared';

/** Filter chips on the list (docs/ux/05-screens.md, screen 2). */
export const FILTER_GROUPS = [
  'all',
  'lab',
  'discharge',
  'imaging',
  'outpatient',
  'other',
] as const;
export type FilterGroup = (typeof FILTER_GROUPS)[number];

export function groupOf(docType: DocType | null): Exclude<FilterGroup, 'all'> {
  switch (docType) {
    case 'lab':
      return 'lab';
    case 'discharge_summary':
      return 'discharge';
    case 'imaging_report':
    case 'imaging_image':
      return 'imaging';
    case 'outpatient_note':
      return 'outpatient';
    default:
      return 'other';
  }
}

export function matchesFilter(
  doc: Pick<DocumentListItemDto, 'docType' | 'status'>,
  group: FilterGroup,
): boolean {
  // Documents still being processed have no type yet; keep them visible.
  if (group === 'all' || doc.status !== 'ready') {
    return true;
  }
  return groupOf(doc.docType) === group;
}

/** Specialty -> design-token colour (sp-* tokens, docs/ux/03-design-system.md). */
const SPECIALTY_TOKEN: Record<Specialty, string> = {
  general_practice: '--hh-sp-gp',
  laboratory: '--hh-sp-lab',
  dietetics: '--hh-sp-diet',
  cardiology: '--hh-sp-cardio',
  radiology: '--hh-sp-radio',
  dermatology: '--hh-sp-derm',
  hand_surgery: '--hh-sp-hand',
  pharmacy: '--hh-sp-pharm',
  physiotherapy: '--hh-sp-physio',
  other: '--hh-ink-3',
};

export function specialtyColor(specialty: Specialty | null): string {
  return `var(${specialty ? SPECIALTY_TOKEN[specialty] : '--hh-ink-3'})`;
}

export interface RowProgress {
  /** i18n key of the step label. */
  key: string;
  params: Record<string, number>;
  percent: number;
}

/** Step label and progress bar value for a row that is being processed. */
export function rowProgress(doc: DocumentListItemDto): RowProgress {
  const total = doc.pageCount ?? 1;
  switch (doc.processingStep) {
    case 'transcribing':
      return {
        key: 'documents.step.transcribing',
        params: { done: Math.min(doc.processedPages + 1, total), total },
        percent: 10 + Math.round((doc.processedPages / total) * 70),
      };
    case 'extracting':
      return { key: 'documents.step.extracting', params: {}, percent: 85 };
    case 'indexing':
      return { key: 'documents.step.indexing', params: {}, percent: 95 };
    default:
      return { key: 'documents.step.queued', params: {}, percent: 5 };
  }
}

/** Year heading for a row: the document date, or the upload date. */
export function yearOf(doc: DocumentListItemDto): number {
  return Number((doc.documentDate ?? doc.createdAt).slice(0, 4));
}

export function groupByYear(
  docs: DocumentListItemDto[],
): { year: number; docs: DocumentListItemDto[] }[] {
  const byYear = new Map<number, DocumentListItemDto[]>();
  for (const doc of docs) {
    const year = yearOf(doc);
    byYear.set(year, [...(byYear.get(year) ?? []), doc]);
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => b - a)
    .map(([year, list]) => ({ year, docs: list }));
}
