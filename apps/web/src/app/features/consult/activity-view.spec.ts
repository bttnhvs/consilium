import type { AnswerBody, AnswerDto, ConsultEvent } from '@consilium/shared';
import { answerRows, firstRows, nextRows, sourceCount } from './activity-view';

const runId = 't';
const start = (agentId: string): ConsultEvent => ({
  type: 'agent_started',
  runId,
  agentId,
  data: { task: null },
});
const finish = (agentId: string, ok = true): ConsultEvent => ({
  type: 'agent_finished',
  runId,
  agentId,
  data: { ok },
});
const decide = (...ids: string[]): ConsultEvent => ({
  type: 'router_decision',
  runId,
  data: { agents: ids.map((agentId) => ({ agentId, task: 'feladat' })) },
});
const after = (...events: ConsultEvent[]) =>
  events
    .reduce(nextRows, firstRows({ mode: 'consilium', specialistId: null }))
    .map(({ id, phase }) => `${id} ${phase}`);

describe('a live consilium', () => {
  it('puts the chosen specialists between the router and the summary', () => {
    expect(
      after(start('router'), finish('router'), decide('a', 'b'), start('a')),
    ).toEqual([
      'router done',
      'a work',
      'b wait',
      'synthesis wait',
      'review wait',
    ]);
  });

  it('has no summary when one specialist is enough, or one is left', () => {
    expect(after(decide('a'))).toEqual([
      'router work',
      'a wait',
      'review wait',
    ]);
    expect(
      after(decide('a', 'b'), finish('a'), finish('b', false), start('review')),
    ).toEqual(['router work', 'a done', 'b failed', 'review work']);
  });
});

const body = (refs: number[]): AnswerBody => ({
  lead: null,
  findings: [
    { title: null, text: 'x', basis: 'documents', attention: false, refs },
  ],
  missing: [],
  questions: [],
  omitted: 0,
});
const answer = (changes: Partial<AnswerDto>): AnswerDto => ({
  agentId: 'gp',
  body: body([1]),
  citations: [],
  steps: [],
  parts: [],
  review: [],
  durationMs: 0,
  ...changes,
});

it('shows a finished answer the same way', () => {
  const parts = [
    { agentId: 'a', task: 't', body: body([1, 2]), steps: [] },
    { agentId: 'b', task: 't', body: null, steps: [] },
  ];
  expect(
    answerRows(answer({ parts })).map((r) => `${r.id} ${r.phase}`),
  ).toEqual(['router done', 'a done', 'b failed', 'review done']);
  expect(sourceCount(answer({ parts }))).toBe(2);
});

it('claims no safety check for answers made before there was one', () => {
  expect(answerRows(answer({ review: null })).map(({ id }) => id)).toEqual([
    'gp',
  ]);
});
