import Anthropic from '@anthropic-ai/sdk';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { $ZodType, output } from 'zod/v4/core';
import { Clock } from '../../common/clock';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { AgentRunsRepository } from './agent-runs.repository';
import { structuredOutput } from './output-format';

export type ModelTier = 'fast' | 'standard' | 'deep';
export type Effort = 'low' | 'medium' | 'high';

/** The provider or its configuration failed; the job may retry. */
export class LlmUnavailableError extends Error {
  constructor(reason: string, options?: { cause?: unknown }) {
    super(`LLM unavailable: ${reason}`, options);
    this.name = 'LlmUnavailableError';
  }
}

/** The model (and its fallback) declined; retrying will not help. */
export class LlmRefusalError extends Error {
  constructor(readonly category: string | null) {
    super('LLM declined the request');
    this.name = 'LlmRefusalError';
  }
}

export interface StructuredCall<T extends $ZodType> {
  userId: string;
  documentId?: string;
  /** Logged in agent_runs, e.g. "ingestion.transcribe". */
  agentId: string;
  tier: ModelTier;
  effort: Effort;
  /** Stable text: cached, so put nothing per-request here. */
  system: string;
  content: Anthropic.Beta.BetaContentBlockParam[];
  schema: T;
  maxTokens?: number;
}

/** Server-side fallback on a refusal (server-defined per model). */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/**
 * The single place the app calls a model. Model IDs come from env
 * (LLM_MODEL_FAST / STANDARD / DEEP), never from code. Every call writes an
 * agent_runs row with tokens and duration; prompts and outputs are never
 * logged or stored.
 */
@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private client: Anthropic | null = null;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly runs: AgentRunsRepository,
    private readonly clock: Clock,
  ) {}

  async structured<T extends $ZodType>(
    call: StructuredCall<T>,
  ): Promise<output<T>> {
    const model = this.modelFor(call.tier);
    const client = this.getClient();
    const started = this.clock.now().getTime();
    let usage: Anthropic.Beta.BetaUsage | null = null;
    let servedBy = model;
    try {
      const response = await client.beta.messages.parse({
        model,
        max_tokens: call.maxTokens ?? 16_000,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        // Cached prefix: the system prompt is identical for every call of
        // this agent (no dates, ids or user data in it).
        system: [
          {
            type: 'text',
            text: call.system,
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: [{ role: 'user', content: call.content }],
        output_config: {
          effort: call.effort,
          format: structuredOutput(call.schema),
        },
      });
      usage = response.usage;
      servedBy = response.model;

      if (response.stop_reason === 'refusal') {
        throw new LlmRefusalError(response.stop_details?.category ?? null);
      }
      if (response.stop_reason === 'max_tokens') {
        throw new LlmUnavailableError('output truncated');
      }
      if (response.parsed_output == null) {
        throw new LlmUnavailableError('no structured output');
      }
      await this.record(call, servedBy, 'ok', usage, started, null);
      return response.parsed_output as output<T>;
    } catch (error) {
      const failure = this.classify(error);
      await this.record(
        call,
        servedBy,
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
    if (error instanceof Anthropic.APIError) {
      // Rate limits, overload, 5xx, auth and connection problems: the job
      // retries with backoff and finally fails as "ai_unavailable".
      return new LlmUnavailableError(`api ${error.status ?? 'connection'}`, {
        cause: error,
      });
    }
    // Includes structured-output parse failures from the SDK.
    return new LlmUnavailableError('unexpected response', { cause: error });
  }

  private async record(
    call: StructuredCall<$ZodType>,
    model: string,
    status: 'ok' | 'error',
    usage: Anthropic.Beta.BetaUsage | null,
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
      inputTokens: usage?.input_tokens ?? 0,
      outputTokens: usage?.output_tokens ?? 0,
      cacheReadTokens: usage?.cache_read_input_tokens ?? 0,
      cacheWriteTokens: usage?.cache_creation_input_tokens ?? 0,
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
        inputTokens: usage?.input_tokens ?? 0,
        outputTokens: usage?.output_tokens ?? 0,
      },
      'Model call',
    );
  }

  private modelFor(tier: ModelTier): string {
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

  private getClient(): Anthropic {
    if (!this.config.ANTHROPIC_API_KEY) {
      throw new LlmUnavailableError('ANTHROPIC_API_KEY not set');
    }
    this.client ??= new Anthropic({
      apiKey: this.config.ANTHROPIC_API_KEY,
      // The queue retries whole jobs with backoff; one quick SDK retry here.
      maxRetries: 1,
      timeout: 120_000,
    });
    return this.client;
  }
}
