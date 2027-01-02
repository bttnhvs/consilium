import {
  applyReview,
  type Reviewable,
  reviewItems,
  type ReviewOutput,
  reviewProblem,
} from './apply-review';

const answer: Reviewable = {
  body: {
    lead: 'Vashiányod van.',
    findings: [
      {
        title: 'Ferritin',
        text: 'A ferritin 11 µg/l.',
        basis: 'documents',
        attention: true,
        refs: [1],
      },
      {
        title: null,
        text: 'Érdemes vasat szedned.',
        basis: 'general',
        attention: false,
        refs: [],
      },
    ],
    missing: ['B12'],
    questions: ['Szedjek vasat?'],
    omitted: 0,
  },
  parts: [
    { agentId: 'dietitian', task: 't', body: null, steps: [] },
    {
      agentId: 'lab_analyst',
      task: 't',
      steps: [],
      body: {
        lead: 'Vashiányod van.',
        findings: [],
        missing: [],
        questions: [],
        omitted: 0,
      },
    },
  ],
};

const issue = (
  id: string,
  text: string | null = null,
): ReviewOutput['issues'][number] => ({
  id,
  rule: 'diagnosis',
  action: text ? 'reword' : 'remove',
  title: null,
  text,
});

it('shows the reviewer every text the user will read', () => {
  expect(reviewItems(answer).map(({ id }) => id)).toEqual([
    'lead',
    'F1',
    'F2',
    'M1',
    'Q1',
    'S2.lead',
  ]);
});

it('rewords and removes exactly what was reported', () => {
  const { answer: result, changes } = applyReview(answer, {
    issues: [issue('lead', 'Ez vashiányra utalhat.'), issue('F2')],
  });
  expect(result.body.lead).toBe('Ez vashiányra utalhat.');
  expect(result.body.findings.map((f) => f.title)).toEqual(['Ferritin']);
  expect(result.parts[1]?.body?.lead).toBe('Vashiányod van.');
  expect(changes.map(({ action }) => action)).toEqual(['reworded', 'removed']);
});

it.each([
  'Szedj be vasat.',
  'A ferritin 12 µg/l.',
  'A ferritin 11 \u{fffd}g/l.',
])('removes the statement when the new wording is no better: %s', (text) => {
  const { answer: result, changes } = applyReview(answer, {
    issues: [issue('F1', text)],
  });
  expect(result.body.findings).toHaveLength(1);
  expect(changes).toEqual([{ rule: 'diagnosis', action: 'removed' }]);
});

it('does not count a new wording that is the old one', () => {
  const item = reviewItems(answer).find(({ kind }) => kind === 'finding');
  if (!item) throw new Error('no finding');
  const { id, title, text } = item;
  const result = applyReview(answer, {
    issues: [{ id, rule: 'diagnosis', action: 'reword', title, text }],
  });
  expect(result).toEqual({ answer, changes: [] });
});

it('does not accept a review of something that is not there', () => {
  const items = reviewItems(answer);
  expect(reviewProblem({ issues: [issue('F2')] }, items)).toBeNull();
  expect(reviewProblem({ issues: [issue('F7')] }, items)).toContain('F7');
});
