import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import type { ConsultEvent, TurnDto } from '@consilium/shared';
import { findingViews } from './answer-view';
import { ConsultApi } from './consult.api';
import { ConsultStore, POLL_MS } from './consult.store';

const turn = (changes: Partial<TurnDto> = {}): TurnDto => ({
  id: 't1',
  question: 'Milyen a ferritinem?',
  status: 'answered',
  failure: null,
  urgent: null,
  answer: null,
  createdAt: '2026-12-28T10:00:00Z',
  ...changes,
});
const asked = { mode: 'single' as const, specialistId: 'gp' };
const refused = (status: number, code: string) =>
  new HttpErrorResponse({ status, error: { code, message: 'x' } });

function setup() {
  const api = {
    list: vi
      .fn()
      .mockResolvedValue({ items: [], dailyLimit: 20, remaining: 5 }),
    get: vi
      .fn()
      .mockResolvedValue({ id: 'c1', title: '', ...asked, turns: [turn()] }),
    create: vi.fn().mockResolvedValue({ id: 'c1', title: '', updatedAt: '' }),
    ask: vi.fn(),
    retry: vi.fn(),
    delete: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [ConsultStore, { provide: ConsultApi, useValue: api }],
  });
  return { api, store: TestBed.inject(ConsultStore) };
}

/** An API call that streams the given events. */
const streaming =
  (events: ConsultEvent[], then: () => void = () => undefined) =>
  async (_id: string, _q: string, next: (event: ConsultEvent) => void) => {
    events.forEach(next);
    then();
  };
const started: ConsultEvent = {
  type: 'agent_started',
  runId: 't1',
  agentId: 'gp',
  data: { task: null },
};

describe('ConsultStore', () => {
  it('creates a conversation, follows the run and shows the answer', async () => {
    const { api, store } = setup();
    store.choose(asked);
    const opened = vi.fn();
    let during: unknown;
    api.ask.mockImplementation(
      async (_: string, __: string, next: (event: ConsultEvent) => void) => {
        next({
          type: 'safety_notice',
          runId: 't1',
          data: { kind: 'physical' },
        });
        next(started);
        next({
          type: 'tool_called',
          runId: 't1',
          agentId: 'gp',
          data: { tool: 'context', detail: null },
        });
        during = [store.live(), store.turns()[0]?.urgent, store.running()];
        next({ type: 'done', runId: 't1', data: turn() });
      },
    );
    await expect(store.ask('Milyen a ferritinem?', opened)).resolves.toBeNull();
    expect(opened).toHaveBeenCalledWith('c1');
    expect(api.create).toHaveBeenCalledWith({
      question: 'Milyen a ferritinem?',
      ...asked,
    });
    expect(during).toEqual([
      {
        turnId: 't1',
        rows: [
          {
            id: 'gp',
            kind: 'specialist',
            phase: 'work',
            task: null,
            steps: [{ tool: 'context', detail: null }],
          },
          {
            id: 'review',
            kind: 'review',
            phase: 'wait',
            task: null,
            steps: [],
          },
        ],
      },
      'physical',
      true,
    ]);
    expect(store.turns()).toEqual([turn()]);
    expect(store.live()).toBeNull();
  });

  it('takes the question back when the server refuses it', async () => {
    const { api, store } = setup();
    api.ask.mockRejectedValue(refused(429, 'question_limit'));
    await expect(store.ask('x', vi.fn())).resolves.toBe('question_limit');
    expect(store.turns()).toEqual([]);
    expect(store.limitReached()).toBe(true);
  });

  it('looks for the answer when the connection breaks', async () => {
    vi.useFakeTimers();
    try {
      const { api, store } = setup();
      api.ask.mockImplementation(
        streaming([started], () => {
          throw new HttpErrorResponse({ status: 0 });
        }),
      );
      await expect(store.ask('x', vi.fn())).resolves.toBeNull();
      expect(store.running()).toBe(true);
      await vi.advanceTimersByTimeAsync(POLL_MS);
      expect(store.running()).toBe(false);
      expect(store.turns()).toEqual([turn()]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores a run after another conversation was opened', async () => {
    const { api, store } = setup();
    let send: (event: ConsultEvent) => void = () => undefined;
    let end: () => void = () => undefined;
    api.ask.mockImplementation(
      (_: string, __: string, next: (event: ConsultEvent) => void) => {
        send = next;
        return new Promise<void>((resolve) => (end = resolve));
      },
    );
    const run = store.ask('x', vi.fn());
    await Promise.resolve();
    await Promise.resolve();
    api.get.mockResolvedValue({ turns: [turn({ id: 'other' })] });
    await store.open('c2');
    send({ type: 'done', runId: 't1', data: turn() });
    end();
    await run;
    expect(store.turns().map(({ id }) => id)).toEqual(['other']);
  });

  it('puts a failed retry back to failed', async () => {
    const { api, store } = setup();
    api.get.mockResolvedValue({ turns: [turn({ status: 'failed' })] });
    await store.open('c1');
    api.retry.mockRejectedValue(refused(409, 'conflict'));
    await expect(store.retry('t1')).resolves.toBe('conflict');
    expect(store.turns()[0]?.status).toBe('failed');
  });
});

it('marks the source of a deleted document', () => {
  const [finding] = findingViews(
    {
      lead: null,
      missing: [],
      questions: [],
      omitted: 0,
      findings: [
        {
          title: null,
          text: 'x',
          basis: 'documents',
          attention: false,
          refs: [1],
        },
      ],
    },
    [],
  );
  expect(finding?.sources).toEqual([{ ref: 1, citation: null }]);
});
