import { Injectable, Logger } from '@nestjs/common';
import type {
  AnswerBody,
  AnswerPart,
  AnswerStep,
  ConsultEvent,
  ConsultMode,
  ReviewChange,
} from '@consilium/shared';
import { withTimeout } from '../common/with-timeout';
import { LlmUnavailableError } from '../providers/llm/llm.types';
import type { VerifiedCitation } from './answer/citations';
import { CaseFiles } from './case-file';
import { SafetyReviewer } from './review/safety-reviewer';
import { withReferral } from './safety/medication-question';
import { type Assignment, Router } from './router/router';
import { type SpecialistRun, SpecialistRunner } from './specialist-runner';
import { findSpecialist } from './specialists';
import { gp } from './specialists/gp';
import { joinCitations, plainSummary } from './synthesis/parts';
import { Synthesizer } from './synthesis/synthesizer';

/** A specialist slower than this is left out of the consilium. */
const SPECIALIST_TIMEOUT_MS = 150_000;

export interface ConsultRequest extends Omit<
  SpecialistRun,
  'onStep' | 'task' | 'caseFile'
> {
  mode: ConsultMode;
  specialistId: string | null;
  emit(event: ProgressEvent): void;
}

/** Progress of a run; the caller adds the run id. */
export type ProgressEvent =
  Extract<
    ConsultEvent,
    {
      type:
        'agent_started' | 'router_decision' | 'tool_called' | 'agent_finished';
    }
  > extends infer E
    ? E extends unknown
      ? Omit<E, 'runId'>
      : never
    : never;

export interface ConsultAnswer {
  agentId: string;
  body: AnswerBody;
  citations: VerifiedCitation[];
  steps: AnswerStep[];
  parts: AnswerPart[];
  review: ReviewChange[];
  /** A model noticed signs of an emergency. */
  urgent: boolean;
}

type Draft = Omit<ConsultAnswer, 'review'>;
type Run = Omit<SpecialistRun, 'onStep' | 'task'>;

/**
 * One question from start to end: router, specialists in parallel, summary,
 * safety check. Specialists never see each other's work; only the summary
 * does, and it may use nothing but their checked findings.
 */
@Injectable()
export class ConsultPipeline {
  private readonly logger = new Logger(ConsultPipeline.name);

  constructor(
    private readonly caseFiles: CaseFiles,
    private readonly router: Router,
    private readonly runner: SpecialistRunner,
    private readonly synthesizer: Synthesizer,
    private readonly reviewer: SafetyReviewer,
  ) {}

  async answer(request: ConsultRequest): Promise<ConsultAnswer> {
    const { emit, mode, specialistId, ...question } = request;
    const run: Run = {
      ...question,
      caseFile: await this.caseFiles.load(request.userId),
    };
    const draft =
      mode === 'consilium'
        ? await this.consilium(run, emit)
        : await this.single(run, specialistId, emit);
    const { answer, changes } = await stage('review', emit, () =>
      this.reviewer.review(run, draft),
    );
    const { body } = answer;
    if (!body.lead && !body.findings.length && !body.missing.length) {
      throw new LlmUnavailableError('nothing passed the safety review');
    }
    return {
      ...answer,
      body: withReferral(body, run.question, run.locale),
      review: changes,
    };
  }

  private async single(
    run: Run,
    specialistId: string | null,
    emit: ConsultRequest['emit'],
  ): Promise<Draft> {
    const specialist = findSpecialist(specialistId) ?? gp;
    const agentId = specialist.id;
    const result = await stage(agentId, emit, () =>
      this.runner.run(specialist, {
        ...run,
        onStep: (data) => emit({ type: 'tool_called', agentId, data }),
      }),
    );
    return { ...result, agentId, parts: [] };
  }

  private async consilium(
    run: Run,
    emit: ConsultRequest['emit'],
  ): Promise<Draft> {
    const { team, urgent } = await stage('router', emit, () =>
      this.router.route(run),
    );
    emit({
      type: 'router_decision',
      data: {
        agents: team.map(({ specialist, task }) => ({
          agentId: specialist.id,
          task,
        })),
      },
    });
    const results = await Promise.all(
      team.map((assignment) => this.part(run, assignment, emit)),
    );
    const done = results.flatMap((result) =>
      result.answer ? [result.answer] : [],
    );
    const [first] = done;
    if (!first) {
      throw new LlmUnavailableError('no specialist could answer');
    }
    const { parts, citations } = joinCitations(done);
    const everyone = results.map(({ agentId, task, answer }): AnswerPart => {
      const part = parts.find((p) => p.agentId === agentId);
      return {
        agentId,
        task,
        body: part?.body ?? null,
        steps: answer?.steps ?? [],
      };
    });
    const shared = {
      citations,
      urgent: urgent || done.some((answer) => answer.urgent),
    };
    if (parts.length === 1) {
      // Nothing to sum up: the only answer is the answer.
      return {
        ...shared,
        agentId: first.agentId,
        body: parts[0]?.body ?? first.body,
        steps: first.steps,
        parts: everyone,
      };
    }
    const failed = everyone.filter((p) => !p.body).map((p) => p.agentId);
    const summary = await stage('synthesis', emit, () =>
      this.synthesizer.summarise(run, parts, citations, failed),
    ).catch((error: unknown) => {
      this.logger.warn(
        { messageId: run.messageId, errorName: nameOf(error) },
        'No summary, showing the findings themselves',
      );
      return null;
    });
    return {
      ...shared,
      agentId: gp.id,
      body: summary ?? plainSummary(parts),
      steps: [],
      parts: everyone,
    };
  }

  /** A specialist that fails is missing from the answer, not the end of it. */
  private async part(
    run: Run,
    { specialist, task }: Assignment,
    emit: ConsultRequest['emit'],
  ) {
    const agentId = specialist.id;
    let open = true;
    const answer = await stage(
      agentId,
      emit,
      () =>
        withTimeout(
          this.runner.run(specialist, {
            ...run,
            task,
            onStep: (data) =>
              open && emit({ type: 'tool_called', agentId, data }),
          }),
          SPECIALIST_TIMEOUT_MS,
        ),
      task,
    ).catch((error: unknown) => {
      this.logger.warn(
        { messageId: run.messageId, agentId, errorName: nameOf(error) },
        'Specialist failed',
      );
      return null;
    });
    open = false;
    return { agentId, task, answer: answer && { ...answer, agentId } };
  }
}

const nameOf = (error: unknown) =>
  error instanceof Error ? error.name : 'unknown';

/** Reports the start and the end of one step of the run. */
async function stage<T>(
  agentId: string,
  emit: ConsultRequest['emit'],
  work: () => Promise<T>,
  task: string | null = null,
): Promise<T> {
  emit({ type: 'agent_started', agentId, data: { task } });
  try {
    const result = await work();
    emit({ type: 'agent_finished', agentId, data: { ok: true } });
    return result;
  } catch (error) {
    emit({ type: 'agent_finished', agentId, data: { ok: false } });
    throw error;
  }
}
