import type {
  AnswerDto,
  AnswerStep,
  ConsultEvent,
  ConsultMode,
} from '@consilium/shared';

export type Phase = 'wait' | 'work' | 'done' | 'failed';

/** One line of "how the answer was made". */
export interface ActivityRow {
  /** A specialist's id, or a stage: router, synthesis, review. */
  id: string;
  kind: 'router' | 'specialist' | 'synthesis' | 'review';
  phase: Phase;
  /** Their part of the question. */
  task: string | null;
  steps: AnswerStep[];
}

/** Whom the user asks: a team, or one specialist. */
export interface Asked {
  mode: ConsultMode;
  specialistId: string | null;
}

const row = (
  id: string,
  kind: ActivityRow['kind'],
  phase: Phase = 'wait',
): ActivityRow => ({ id, kind, phase, task: null, steps: [] });

/** The rows before anything is known about the run. */
export function firstRows({ mode, specialistId }: Asked): ActivityRow[] {
  return mode === 'consilium'
    ? [
        row('router', 'router', 'work'),
        row('synthesis', 'synthesis'),
        row('review', 'review'),
      ]
    : [row(specialistId ?? '', 'specialist', 'work'), row('review', 'review')];
}

/** The rows after an event of the run. */
export function nextRows(
  rows: ActivityRow[],
  event: ConsultEvent,
): ActivityRow[] {
  const change = (
    id: string,
    changes: (r: ActivityRow) => Partial<ActivityRow>,
  ) => rows.map((r) => (r.id === id ? { ...r, ...changes(r) } : r));
  switch (event.type) {
    case 'router_decision': {
      const team = event.data.agents.map(({ agentId, task }) => ({
        ...row(agentId, 'specialist'),
        task,
      }));
      return rows.flatMap((r) => {
        if (r.kind === 'router') return [r, ...team];
        // A single specialist needs no summary.
        return r.kind === 'synthesis' && team.length < 2 ? [] : [r];
      });
    }
    case 'agent_started':
      return change(event.agentId, () => ({ phase: 'work' })).filter(
        (r) =>
          // Skipped when only one specialist could answer.
          event.agentId !== 'review' ||
          r.kind !== 'synthesis' ||
          r.phase !== 'wait',
      );
    case 'tool_called':
      return change(event.agentId, (r) => ({
        steps: [...r.steps, event.data],
      }));
    case 'agent_finished':
      return change(event.agentId, () => ({
        phase: event.data.ok ? 'done' : 'failed',
      }));
    default:
      return rows;
  }
}

/** The same rows for a finished answer. */
export function answerRows(answer: AnswerDto): ActivityRow[] {
  const review = answer.review ? [row('review', 'review', 'done')] : [];
  if (answer.parts.length === 0) {
    const own = row(answer.agentId, 'specialist', 'done');
    return [{ ...own, steps: answer.steps }, ...review];
  }
  const answered = answer.parts.filter(({ body }) => body).length;
  return [
    row('router', 'router', 'done'),
    ...answer.parts.map(({ agentId, task, body, steps }): ActivityRow => ({
      id: agentId,
      kind: 'specialist',
      phase: body ? 'done' : 'failed',
      task,
      steps,
    })),
    ...(answered > 1 ? [row('synthesis', 'synthesis', 'done')] : []),
    ...review,
  ];
}

/** Sources behind anything the answer shows. */
export function sourceCount({ body, parts }: AnswerDto): number {
  const bodies = [body, ...parts.flatMap((part) => part.body ?? [])];
  return new Set(
    bodies.flatMap(({ findings }) => findings.flatMap(({ refs }) => refs)),
  ).size;
}
