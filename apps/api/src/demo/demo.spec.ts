import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import {
  DEMO_NOW,
  extractionSchema,
  locales,
  valuesProblem,
} from '@consilium/shared';
import { normalizeLab } from '../modules/labs/normalize-lab';
import { demoId } from './demo-ids';
import { DEMO_DOCUMENTS } from './documents';
import { extractionOf, pageTexts } from './page-text';
import { PHOTO_SERIES, PLANS, readings, REMINDERS } from './patient';
import { DEMO_QUESTIONS } from './questions';
import { pauses, readRecordings } from './recordings';

const FILES = join(__dirname, '../assets/demo');
const keys = DEMO_DOCUMENTS.map(({ key }) => key);

describe('the demo patient', () => {
  it('has a file with the right pages for every document', async () => {
    for (const document of DEMO_DOCUMENTS) {
      const pdf = await PDFDocument.load(
        readFileSync(join(FILES, `${document.key}.pdf`)),
      );
      expect(pdf.getPageCount(), document.key).toBe(document.pages.length);
    }
    for (const { key, photos } of PHOTO_SERIES) {
      photos.forEach((_, i) =>
        expect(existsSync(join(FILES, `${key}-${i + 1}.jpg`))).toBe(true),
      );
    }
  });

  it('has data that the reading step could have given', () => {
    for (const document of DEMO_DOCUMENTS) {
      const extraction = extractionOf(document, document.summary.hu);
      expect(extractionSchema.safeParse(extraction).success).toBe(true);
      expect(pageTexts(document).join()).not.toContain('{labs}');
      for (const [i, lab] of extraction.labValues.entries()) {
        // Joined into a trend, not left on its own.
        expect(normalizeLab(lab, i).analyteKey, lab.name).toMatch(
          /^[a-z0-9_]+$/,
        );
      }
    }
  });

  it('refers only to documents that exist', () => {
    for (const { document } of [...REMINDERS, ...PLANS]) {
      if (document) expect(keys).toContain(document);
    }
  });

  it('lives before the demo moment', () => {
    const now = Date.parse(DEMO_NOW);
    for (const { at, values } of readings()) {
      expect(at.getTime()).toBeLessThanOrEqual(now);
      expect(valuesProblem(values)).toBeNull();
    }
    const today = DEMO_NOW.slice(0, 10);
    expect(DEMO_DOCUMENTS.every(({ date }) => date < today)).toBe(true);
  });
});

describe('the recordings', () => {
  const { consultations, explanations } = readRecordings(FILES);

  it('answer every question in both languages', () => {
    for (const locale of locales) {
      expect(consultations[locale].map(({ id }) => id)).toEqual(
        DEMO_QUESTIONS.map(({ id }) => id),
      );
      for (const { events } of consultations[locale]) {
        expect(events.at(-1)?.event.type).toBe('done');
      }
    }
  });

  it('cite only documents of the same patient', () => {
    for (const locale of locales) {
      const ids = new Set(keys.map((key) => demoId(locale, key)));
      for (const { id, events } of consultations[locale]) {
        const last = events.at(-1)?.event;
        const cited =
          last?.type === 'done' ? (last.data.answer?.citations ?? []) : [];
        expect(cited.length, id).toBeGreaterThan(0);
        for (const source of cited) {
          if (source.type === 'document') {
            expect(ids.has(source.documentId), id).toBe(true);
          }
        }
      }
    }
  });

  it('explain every document', () => {
    for (const locale of locales) {
      expect(Object.keys(explanations[locale]).sort()).toEqual(
        [...keys].sort(),
      );
    }
  });

  it('play faster than they were made, but not at once', () => {
    const event = { type: 'done' } as never;
    expect(
      pauses([
        { at: 20, event },
        { at: 900, event },
        { at: 60_000, event },
      ]),
    ).toEqual([250, 880, 1800]);
  });
});
