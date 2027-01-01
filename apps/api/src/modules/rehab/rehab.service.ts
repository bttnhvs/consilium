import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  RehabDto,
  RehabExerciseInput,
  RehabPlanInput,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ApiException } from '../../common/errors/api.exception';
import { found } from '../../common/errors/found';
import { dayOf } from '../conversations/day';
import { DocumentsRepository } from '../documents/documents.repository';
import { closedPlans, rehabPlan, weekStart } from './rehab-view';
import { RehabRepository } from './rehab.repository';

@Injectable()
export class RehabService {
  constructor(
    private readonly repository: RehabRepository,
    private readonly documents: DocumentsRepository,
    private readonly clock: Clock,
  ) {}

  async get(userId: string): Promise<RehabDto> {
    const today = dayOf(this.clock.now());
    const plans = await this.repository.plans(userId);
    const running = plans.find(({ plan }) => plan.endedOn === null);
    const closed = closedPlans(plans.map(({ plan }) => plan));
    if (!running) return { today, current: null, closed };
    const { id } = running.plan;
    const [exercises, log] = await Promise.all([
      this.repository.exercises(userId, id),
      this.repository.log(userId, id, weekStart(today)),
    ]);
    return {
      today,
      current: rehabPlan(running, exercises, log, today),
      closed,
    };
  }

  async addPlan(userId: string, input: RehabPlanInput): Promise<void> {
    await this.requireOwnSource(userId, input);
    if (!(await this.repository.addPlan(userId, input))) {
      throw new ApiException(
        HttpStatus.CONFLICT,
        'conflict',
        'Another plan is running',
      );
    }
  }

  async updatePlan(
    userId: string,
    id: string,
    input: RehabPlanInput,
  ): Promise<void> {
    await this.requireOwnSource(userId, input);
    found(await this.repository.updatePlan(userId, id, input));
  }

  async closePlan(userId: string, id: string): Promise<void> {
    const endedOn = dayOf(this.clock.now());
    found(await this.repository.updatePlan(userId, id, { endedOn }));
  }

  /** With its exercises and everything ticked. */
  async deletePlan(userId: string, id: string): Promise<void> {
    found(await this.repository.deletePlan(userId, id));
  }

  async addExercise(
    userId: string,
    planId: string,
    input: RehabExerciseInput,
  ): Promise<void> {
    const plans = await this.repository.plans(userId);
    found(plans.find(({ plan }) => plan.id === planId && !plan.endedOn));
    await this.repository.addExercise(userId, planId, input);
  }

  async updateExercise(
    userId: string,
    id: string,
    input: RehabExerciseInput,
  ): Promise<void> {
    found(await this.repository.updateExercise(userId, id, input));
  }

  /** Takes it off the plan; the days it was done stay. */
  async endExercise(userId: string, id: string): Promise<void> {
    const endedOn = dayOf(this.clock.now());
    found(await this.repository.updateExercise(userId, id, { endedOn }));
  }

  async setTimes(
    userId: string,
    exerciseId: string,
    day: string,
    times: number,
  ): Promise<void> {
    const { timesPerDay } = found(
      await this.repository.findExercise(userId, exerciseId),
    );
    await this.repository.setTimes(userId, {
      exerciseId,
      day,
      times: Math.min(times, timesPerDay),
    });
  }

  private async requireOwnSource(
    userId: string,
    { sourceDocumentId }: RehabPlanInput,
  ): Promise<void> {
    if (sourceDocumentId) {
      found(await this.documents.findById(userId, sourceDocumentId));
    }
  }
}
