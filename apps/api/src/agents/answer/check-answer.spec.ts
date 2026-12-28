import type { SpecialistAnswer } from './answer.schema';
import {
  checkAnswer,
  type CitableDocument,
  isEmptyAnswer,
} from './check-answer';

type Finding = SpecialistAnswer['findings'][number];

const documents = new Map<string, CitableDocument>([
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

  it('corrects a wrong page number', () => {
    const { citations } = check({
      findings: [finding({ citations: [cite(undefined, 1)] })],
    });
    expect(citations[0]?.pageNo).toBe(2);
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
