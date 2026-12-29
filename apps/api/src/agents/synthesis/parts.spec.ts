import type { AnswerFinding } from '@consilium/shared';
import {
  type CheckedPart,
  checkSynthesis,
  joinCitations,
  numbered,
  plainSummary,
} from './parts';

const finding = (
  text: string,
  basis: AnswerFinding['basis'],
  refs: number[] = [],
): AnswerFinding => ({ title: null, text, basis, attention: true, refs });

const part = (
  agentId: string,
  findings: AnswerFinding[],
  quotes: string[],
): CheckedPart => ({
  agentId,
  body: { lead: 'x', findings, missing: ['B12'], questions: [], omitted: 0 },
  citations: quotes.map((quote, i) => ({
    ref: i + 1,
    documentId: 'doc',
    pageNo: 1,
    quote,
  })),
});

const { parts, citations } = joinCitations([
  part(
    'lab_analyst',
    [finding('Ferritin 11 µg/l.', 'documents', [1])],
    ['Ferritin · 11 · µg/l'],
  ),
  part(
    'dietitian',
    [
      finding('Vas 6 µmol/l, ferritin 11 µg/l.', 'documents', [1, 2]),
      finding('A hús sok vasat tartalmaz.', 'general'),
    ],
    ['Vas · 6 · µmol/l', 'Ferritin · 11 · µg/l'],
  ),
]);
const source = numbered(parts);

const check = (text: string, from: string[], lead = 'Alacsony a ferritin.') =>
  checkSynthesis(
    {
      lead,
      findings: [{ title: null, text, from, attention: true }],
      missing: [],
      questions: [],
    },
    source,
    citations,
  );

it('numbers the sources of all specialists together', () => {
  expect(citations.map((c) => c.quote)).toEqual([
    'Ferritin · 11 · µg/l',
    'Vas · 6 · µmol/l',
  ]);
  expect(parts[1]?.body.findings[0]?.refs).toEqual([2, 1]);
  expect(source.map(({ id }) => id)).toEqual(['F1', 'F2', 'F3']);
});

it('takes sources, basis and names from the findings, not from the model', () => {
  const { body, problems } = check('A ferritin 11 µg/l.', ['F1', 'F2']);
  expect(problems).toEqual([]);
  expect(body.findings[0]).toMatchObject({
    basis: 'documents',
    refs: [1, 2],
    said: ['lab_analyst', 'dietitian'],
  });
});

it.each([
  ['nothing it rests on', 'Alacsony.', []],
  ['an unknown finding', 'Alacsony.', ['F1', 'F9']],
  ['a value nobody found', 'A ferritin 12 µg/l.', ['F1']],
  ['general knowledge joined with a result', 'Egyél húst.', ['F1', 'F3']],
  ['medication advice', 'Hagyd abba a gyógyszert.', ['F1']],
])('refuses %s, and the lead with it', (_, text, from) => {
  const { body, problems } = check(text, from);
  expect(problems).toHaveLength(1);
  expect(body.findings).toEqual([]);
  expect(body.lead).toBeNull();
});

it('can show the findings in turn when there is no summary', () => {
  const body = plainSummary(parts);
  expect(body.findings.map((f) => f.said)).toEqual([
    ['lab_analyst'],
    ['dietitian'],
    ['dietitian'],
  ]);
  expect(body.missing).toEqual(['B12']);
});
