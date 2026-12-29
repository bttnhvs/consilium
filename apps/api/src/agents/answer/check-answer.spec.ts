import type { SpecialistAnswer } from './answer.schema';
import { checkAnswer, type Citable, isEmptyAnswer } from './check-answer';

type Finding = SpecialistAnswer['findings'][number];

const documents = new Map<string, Citable>([
  [
    'D1',
    {
      documentId: 'doc-1',
      pages: [
        { pageNo: 1, text: 'Példa Labor Kft.' },
        { pageNo: 2, text: '| Ferritin | 11 L | µg/l | 15–150 |' },
      ],
    },
  ],
  [
    'M1',
    {
      series: {
        kind: 'weight',
        from: new Date('2026-11-28T10:00:00Z'),
        to: new Date('2026-12-28T10:00:00Z'),
      },
      pages: [
        {
          pageNo: 1,
          text: 'average of 9 readings: 63.4 kg\nchange from 2026-12-01 to 2026-12-27: -0.8 kg',
        },
      ],
    },
  ],
]);
const cite = (quote = 'Ferritin | 11 L | µg/l', page = 2, doc = 'D1') => ({
  doc,
  page,
  quote,
});
const finding = (changes: Partial<Finding> = {}): Finding => ({
  title: 'Alacsony ferritin',
  text: 'A ferritin 11 µg/l.',
  basis: 'documents',
  attention: true,
  citations: [cite()],
  ...changes,
});
const answer = (changes: Partial<SpecialistAnswer> = {}): SpecialistAnswer => ({
  lead: 'A ferritin alacsony.',
  findings: [finding()],
  missing: [],
  questions: [],
  urgent: false,
  ...changes,
});
const check = (changes: Partial<SpecialistAnswer>) =>
  checkAnswer(answer(changes), documents);

describe('checkAnswer', () => {
  it('numbers verified sources and reuses the same one', () => {
    const { body, citations, problems } = check({
      findings: [finding(), finding({ text: 'Tartományon kívüli.' })],
    });
    expect(problems).toEqual([]);
    expect(body.findings.map((f) => f.refs)).toEqual([[1], [1]]);
    expect(citations).toEqual([
      {
        ref: 1,
        documentId: 'doc-1',
        pageNo: 2,
        quote: 'Ferritin · 11 L · µg/l',
      },
    ]);
  });

  it('checks home measurements the same way, one source per series', () => {
    const { body, citations, problems } = check({
      lead: 'Az átlagod 63,4 kg.',
      findings: [
        finding({
          text: 'Az átlag 63,4 kg.',
          citations: [cite('average of 9 readings: 63.4 kg', 1, 'M1')],
        }),
        finding({
          text: 'Ez 0,8 kg csökkenés.',
          citations: [
            cite('change from 2026-12-01 to 2026-12-27: -0.8 kg', 1, 'M1'),
          ],
        }),
        finding({
          text: 'A legkisebb 61 kg volt.',
          citations: [cite('average of 9 readings: 63.4 kg', 1, 'M1')],
        }),
      ],
    });
    expect(body.findings.map((f) => f.refs)).toEqual([[1], [1]]);
    expect(citations).toHaveLength(1);
    expect(citations[0]?.series?.kind).toBe('weight');
    expect(problems).toHaveLength(1);
  });

  it('corrects a wrong page number', () => {
    const { citations } = check({
      findings: [finding({ citations: [cite(undefined, 1)] })],
    });
    expect(citations[0]).toMatchObject({ pageNo: 2 });
  });

  it.each([
    ['without a citation', { citations: [] }],
    ['with an invented quote', { citations: [cite('Ferritin | 9 L')] }],
    ['citing an unknown document', { citations: [cite(undefined, 2, 'D9')] }],
    ['with a value that is not in the quote', { text: 'A ferritin 12 µg/l.' }],
    ['with medication advice', { text: 'Hagyd abba a vaskészítményt.' }],
  ])('drops a finding %s, and the lead with it', (_, changes) => {
    const { body, problems } = check({ findings: [finding(changes)] });
    expect(body).toMatchObject({ findings: [], lead: null, omitted: 1 });
    expect(problems).toHaveLength(1);
  });

  it('keeps a finding that still has a good source', () => {
    const { body, problems } = check({
      findings: [finding({ citations: [cite(), cite('nincs ilyen sor')] })],
    });
    expect(body.findings[0]?.refs).toEqual([1]);
    expect(problems).toHaveLength(1);
  });

  it('lets general knowledge through without a source', () => {
    const { body } = check({
      findings: [
        finding({
          basis: 'general',
          text: 'Felnőttnél 15 µg/l.',
          citations: [],
        }),
      ],
    });
    expect(body.findings).toHaveLength(1);
  });

  it('drops unsupported values outside the findings', () => {
    const { body } = check({
      lead: 'A ferritin 12 µg/l.',
      missing: ['A CRP 8 mg/l volt.', 'Friss vérkép.'],
      questions: ['Miért 9 µg/l?', 'Emeljem az adagot?'],
    });
    expect(body.lead).toBeNull();
    expect(body.missing).toEqual(['Friss vérkép.']);
    expect(body.questions).toEqual(['Emeljem az adagot?']);
  });

  it('knows when nothing is left', () => {
    expect(
      isEmptyAnswer(check({ findings: [finding({ citations: [] })] })),
    ).toBe(true);
    expect(isEmptyAnswer(check({}))).toBe(false);
  });
});
