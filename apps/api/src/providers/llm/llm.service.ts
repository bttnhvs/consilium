import { Inject, Injectable, Logger } from '@nestjs/common';
import { type $ZodType, type output, safeParse } from 'zod/v4/core';
import { Clock } from '../../common/clock';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { AgentRunsRepository } from './agent-runs.repository';
import {
  type Effort,
  type LlmContent,
  LlmProvider,
  LlmRefusalError,
  LlmUnavailableError,
  type LlmUsage,
  type ModelTier,
  NO_USAGE,
} from './llm.types';

export interface StructuredCall<T extends $ZodType> {
  userId: string;
  documentId?: string;
  /** Logged in agent_runs, e.g. "ingestion.transcribe". */
  agentId: string;
  tier: ModelTier;
  effort: Effort;
  /** Stable text: cached, so put nothing per-request here. */
  system: string;
  content: LlmContent[];
  schema: T;
  maxTokens?: number;
}

/**
 * The single place the app calls a model. The vendor (LLM_PROVIDER) and the
 * model IDs (LLM_MODEL_FAST / STANDARD / DEEP) come from env, never from
 * code. Every call writes an agent_runs row with tokens and duration;
 * prompts and outputs are never logged or stored.
 */
@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly provider: LlmProvider,
    private readonly runs: AgentRunsRepository,
    private readonly clock: Clock,
  ) {}

  async structured<T extends $ZodType>(
    call: StructuredCall<T>,
  ): Promise<output<T>> {
    let model = this.modelFor(call.tier);
    const started = this.clock.now().getTime();
    let usage = NO_USAGE;
    try {
      const response = await this.provider.generate({
        agentId: call.agentId,
        model,
        effort: call.effort,
        system: call.system,
        content: call.content,
        schema: call.schema,
        maxTokens: call.maxTokens ?? 16_000,
      });
      model = response.model;
      usage = response.usage;
      if (response.failure) {
        throw response.failure;
      }
      // Never trust the vendor's schema support: validate every answer.
      const parsed = safeParse(call.schema, response.output);
      if (!parsed.success) {
        throw new LlmUnavailableError('output does not match the schema');
      }
      await this.record(call, model, 'ok', usage, started, null);
      return parsed.data;
    } catch (error) {
      const failure = this.classify(error);
      await this.record(
        call,
        model,
        'error',
        usage,
        started,
        failure.name,
      ).catch(() => undefined);
      throw failure;
    }
  }

  private classify(error: unknown): Error {
    if (
      error instanceof LlmRefusalError ||
      error instanceof LlmUnavailableError
    ) {
      return error;
    }
    // Network errors, timeouts, anything unexpected from an SDK: the job
    // retries with backoff and finally fails as "ai_unavailable".
    return new LlmUnavailableError('unexpected response', { cause: error });
  }

  private async record(
    call: StructuredCall<$ZodType>,
    model: string,
    status: 'ok' | 'error',
    usage: LlmUsage,
    started: number,
    error: string | null,
  ): Promise<void> {
    const durationMs = this.clock.now().getTime() - started;
    await this.runs.insert({
      userId: call.userId,
      documentId: call.documentId ?? null,
      agentId: call.agentId,
      model,
      status,
      ...usage,
      durationMs,
      error,
    });
    this.logger.log(
      {
        agentId: call.agentId,
        documentId: call.documentId,
        model,
        status,
        durationMs,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
      },
      'Model call',
    );
  }

  private modelFor(tier: ModelTier): string {
    if (this.config.LLM_PROVIDER === 'fake') {
      return 'fake';
    }
    const model = {
      fast: this.config.LLM_MODEL_FAST,
      standard: this.config.LLM_MODEL_STANDARD,
      deep: this.config.LLM_MODEL_DEEP,
    }[tier];
    if (!model) {
      throw new LlmUnavailableError(`LLM_MODEL_${tier.toUpperCase()} not set`);
    }
    return model;
  }
}
