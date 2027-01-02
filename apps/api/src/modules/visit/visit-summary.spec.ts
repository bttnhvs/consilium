import type { LabAnalyteDto, ProfileDto, VisitPart } from '@consilium/shared';
import { type VisitData, visitSummary } from './visit-summary';
import { wrap } from '../../common/pdf/text';
import { visitPdf } from './visit-pdf';

const profile: ProfileDto = {
  birthDate: '1990-12-02',
  sex: 'female',
  heightCm: null,
  bloodType: null,
  conditions: [],
  allergies: [],
  medications: [],
  suggestions: [],
};
const empty: VisitData = {
  questions: [],
  profile,
  analytes: [],
  readings: [],
  symptoms: [],
};
const ferritin = (flag: 'low' | 'normal'): LabAnalyteDto => ({
  key: 'ferritin',
  name: { hu: 'Ferritin', en: 'Ferritin' },
  unit: 'µg/l',
  count: 2,
  latest: {
    documentId: 'd',
    documentTitle: 'Lelet',
    institution: 'Példa Labor Kft.',
    page: 1,
    date: '2026-10-14',
    value: 11.5,
    refLow: 15,
    refHigh: 150,
    flag,
    confidence: 'high',
    printed: { name: 'Ferritin', value: 11.5, unit: 'µg/l' },
    converted: false,
  },
});
const medication = (name: string, endDate: string | null) => ({
  id: name,
  name,
  kind: 'drug' as const,
  activeIngredient: null,
  dose: '1 kapszula',
  schedule: 'naponta',
  startDate: null,
  endDate,
});
const lines = (data: VisitData, part: VisitPart) =>
  visitSummary(data, 'hu', '2026-11-18').sections.find((s) => s.part === part)
    ?.lines;

describe('visitSummary', () => {
  it('says when there is no data, and lists no empty questions', () => {
    expect(lines(empty, 'questions')).toEqual([]);
    expect(lines(empty, 'labs')).toEqual([
      'A feltöltött leletek legutóbbi értékei között nincs ilyen.',
    ]);
    // Before the birthday of the year.
    expect(lines(empty, 'basics')).toEqual([
      'Születési dátum: 1990. dec. 2. (35 éves)',
      'Nem: nő',
      'Allergia: nincs megadva',
    ]);
  });

  it('puts the date and the laboratory next to a value outside', () => {
    expect(lines({ ...empty, analytes: [ferritin('low')] }, 'labs')).toEqual([
      'Ferritin: 11,5 µg/l (alacsony, tartomány: 15–150), 2026. okt. 14., Példa Labor Kft.',
    ]);
    expect(
      lines({ ...empty, analytes: [ferritin('normal')] }, 'labs'),
    ).toHaveLength(1);
  });

  it('lists only what is taken now', () => {
    const medications = [
      medication('Mintavas', null),
      medication('Régi minta', '2026-06-01'),
    ];
    expect(
      lines({ ...empty, profile: { ...profile, medications } }, 'medications'),
    ).toEqual(['Mintavas, 1 kapszula, naponta']);
  });

  it('writes sleep and steps as totals of a day', () => {
    const stats = (values: object) => ({
      count: 28,
      average: values,
      lowest: values,
      highest: values,
    });
    expect(
      lines(
        {
          ...empty,
          readings: [
            { kind: 'sleep', stats: stats({ sleep_minutes: 434 }) },
            { kind: 'steps', stats: stats({ steps: 7173 }) },
          ],
        },
        'readings',
      ),
    ).toEqual([
      'Alvás, naponta: 7 ó 14 p (28 nap adatából, legkevesebb 7 ó 14 p, legtöbb 7 ó 14 p)',
      'Lépésszám, naponta: 7173 lépés (28 nap adatából, legkevesebb 7173, legtöbb 7173)',
    ]);
  });

  it('says how many symptoms did not fit', () => {
    const symptoms = Array.from({ length: 14 }, (_, i) => ({
      id: String(i),
      date: '2026-11-17',
      text: 'Fejfájás',
      severity: 'mild' as const,
      tags: [],
    }));
    const shown = lines({ ...empty, symptoms }, 'symptoms');
    expect(shown).toHaveLength(13);
    expect(shown?.at(-1)).toBe('és még 2');
  });
});

describe('visitPdf', () => {
  it('breaks lines at words and cuts a word that is too long', () => {
    const wide = (text: string) => text.length;
    expect(wrap('egy kettő három', 9, wide)).toEqual(['egy kettő', 'három']);
    expect(wrap('abcdefghij kl', 4, wide)).toEqual([
      'abcd',
      'efgh',
      'ij',
      'kl',
    ]);
  });

  it('keeps every letter and flows onto a second page', async () => {
    const questions = Array.from({ length: 30 }, (_, i) => ({
      id: String(i),
      text: `Árvíztűrő tükörfúrógép ${i}: ${'hosszú kitalált kérdés '.repeat(6)}?`,
      fromConsult: false,
    }));
    const data = { ...empty, questions, analytes: [ferritin('low')] };
    const pdf = await visitPdf(
      visitSummary(data, 'hu', '2026-11-18'),
      (n, of) => `${n}/${of}`,
    );
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const file = await getDocument({ data: pdf, verbosity: 0 }).promise;
    expect(file.numPages).toBeGreaterThan(1);
    const texts: string[] = [];
    for (let n = 1; n <= file.numPages; n += 1) {
      const { items } = await (await file.getPage(n)).getTextContent();
      texts.push(items.map((i) => ('str' in i ? i.str : '')).join(' '));
    }
    const all = texts.join(' ');
    expect(all).toContain('Árvíztűrő tükörfúrógép 29');
    expect(all).toContain('Példa Labor Kft.');
    expect(all).toContain('Nem orvosi dokumentum');
  });
});
