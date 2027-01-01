import type { Extraction } from '@consilium/shared';
import type { DemoDocument, DemoLab } from './documents';

const HEADS = {
  hu: '| Vizsgálat | Eredmény | Egység | Referencia |',
  en: '| Test | Result | Unit | Reference |',
};

function table(language: 'hu' | 'en', labs: DemoLab[]): string {
  const number = (value: number) =>
    language === 'hu' ? String(value).replace('.', ',') : String(value);
  const range = (low: number | null, high: number | null) =>
    low === null
      ? `< ${number(high ?? 0)}`
      : high === null
        ? `> ${number(low)}`
        : `${number(low)}–${number(high)}`;
  return [
    HEADS[language],
    '| --- | --- | --- | --- |',
    ...labs.map(
      ([name, value, unit, low, high]) =>
        `| ${name} | ${number(value)} | ${unit} | ${range(low, high)} |`,
    ),
  ].join('\n');
}

/** The text of each page, as a transcription would give it. */
export function pageTexts({ pages, labs = [], language }: DemoDocument) {
  return pages.map((text, i) =>
    text.replace(
      '{labs}',
      table(
        language,
        labs.filter((lab) => lab[5] === i + 1),
      ),
    ),
  );
}

/** What the reading step would have found in the document. */
export function extractionOf(
  document: DemoDocument,
  summary: string,
): Extraction {
  const found = <T>(value: T) => ({
    value,
    page: 1,
    confidence: 'high' as const,
  });
  return {
    docType: found(document.type),
    title: found(document.title),
    documentDate: found(document.date),
    institution: found(document.institution),
    doctor: found(document.doctor),
    specialty: found(document.specialty),
    language: found(document.language),
    diagnoses: (document.diagnoses ?? []).map(({ page = 1, ...diagnosis }) => ({
      ...diagnosis,
      page,
      confidence: 'high',
    })),
    medications: (document.medications ?? []).map(({ page = 1, ...rest }) => ({
      ...rest,
      page,
      confidence: 'high',
    })),
    labValues: (document.labs ?? []).map(
      ([name, valueNum, unit, refLow, refHigh, page]) => ({
        name,
        valueNum,
        valueText: null,
        unit,
        refLow,
        refHigh,
        flag:
          refLow !== null && valueNum < refLow
            ? 'low'
            : refHigh !== null && valueNum > refHigh
              ? 'high'
              : 'normal',
        page,
        confidence: 'high',
      }),
    ),
    followUps: (document.followUps ?? []).map(({ page = 1, ...rest }) => ({
      ...rest,
      page,
      confidence: 'high',
    })),
    summary,
  };
}
