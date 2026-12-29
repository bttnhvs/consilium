import { Injectable } from '@nestjs/common';
import * as z from 'zod/mini';
import { Clock } from '../../common/clock';
import { LlmService } from '../../providers/llm/llm.service';
import { LlmUnavailableError } from '../../providers/llm/llm.types';
import { questionContext } from '../question-context';
import type { SpecialistRun } from '../specialist-runner';
import { findSpecialist, SPECIALISTS } from '../specialists';
import type { Specialist } from '../specialists/specialist.types';
import { routerPrompt } from './router.prompt';

export const MAX_SPECIALISTS = 3;

const routerSchema = z.object({
  /** First what is asked, then who answers it: skipping this loses parts. */
  parts: z.array(z.object({ asks: z.string(), specialist: z.string() })),
  specialists: z
    .array(z.object({ id: z.string(), task: z.string() }))
    .check(z.minLength(1)),
  urgent: z.boolean(),
});
export type RouterOutput = z.infer<typeof routerSchema>;

export interface Assignment {
  specialist: Specialist;
  task: string;
}

const SYSTEM = routerPrompt(SPECIALISTS);

/** Decides who answers. A fast model, one call, no tools. */
@Injectable()
export class Router {
  constructor(
    private readonly llm: LlmService,
    private readonly clock: Clock,
  ) {}

  async route(
    run: Omit<SpecialistRun, 'onStep' | 'task'>,
  ): Promise<{ team: Assignment[]; urgent: boolean }> {
    const output = await this.llm.structured({
      userId: run.userId,
      conversationId: run.conversationId,
      messageId: run.messageId,
      agentId: 'router',
      tier: 'fast',
      effort: 'medium',
      system: SYSTEM,
      content: [
        {
          kind: 'text',
          text: questionContext({
            ...run.caseFile,
            today: this.clock.now(),
            locale: run.locale,
            history: run.history,
            question: run.question,
          }),
        },
      ],
      schema: routerSchema,
    });
    const team = toTeam(output);
    if (team.length === 0) {
      throw new LlmUnavailableError('the router named no known specialist');
    }
    return { team, urgent: output.urgent };
  }
}

/** Known specialists only, each once, at most three. */
export function toTeam({ parts, specialists }: RouterOutput): Assignment[] {
  const team = new Map<string, Assignment>();
  const named = parts.map((part) => ({ id: part.specialist, task: part.asks }));
  // Someone named for a part but left out of the list is asked that part.
  for (const { id, task } of [...specialists, ...named]) {
    const specialist = findSpecialist(id.trim());
    if (specialist && !team.has(specialist.id)) {
      team.set(specialist.id, { specialist, task: task.trim() });
    }
  }
  return [...team.values()].slice(0, MAX_SPECIALISTS);
}
