import type { TurnDto } from '@consilium/shared';
import { historyBefore, titleFrom } from './conversations.mapper';
import { dayOf } from './day';

const turn = (id: string, answered = true): TurnDto => ({
  id,
  question: `q-${id}`,
  status: answered ? 'answered' : 'failed',
  failure: answered ? null : 'unavailable',
  urgent: null,
  createdAt: '2026-12-28T10:00:00Z',
  answer: answered
    ? {
        agentId: 'gp',
        body: {
          lead: `lead-${id}`,
          findings: [],
          missing: [],
          questions: [],
          omitted: 0,
        },
        citations: [],
        steps: [],
        parts: [],
        review: [],
        durationMs: 1,
      }
    : null,
});

it('gives the agent the last answered turns before the question', () => {
  const turns = ['1', '2', '3', '4'].map((id) => turn(id));
  turns.push(turn('5', false), turn('6', false));
  expect(historyBefore(turns, '6').map((t) => t.answer)).toEqual([
    'lead-2',
    'lead-3',
    'lead-4',
  ]);
  expect(historyBefore(turns, '2')).toHaveLength(1);
  expect(historyBefore(turns, '1')).toEqual([]);
});

it('cuts a long title at a word', () => {
  expect(titleFrom('  Rövid\nkérdés ')).toBe('Rövid kérdés');
  const title = titleFrom('ferritin '.repeat(20));
  expect(title.length).toBeLessThanOrEqual(81);
  expect(title).toMatch(/ferritin…$/);
});

it('counts days by the Hungarian calendar', () => {
  expect(dayOf(new Date('2026-12-28T22:59:00Z'))).toBe('2026-12-28');
  expect(dayOf(new Date('2026-12-28T23:01:00Z'))).toBe('2026-12-29');
  expect(dayOf(new Date('2026-07-01T22:01:00Z'))).toBe('2026-07-02');
});
