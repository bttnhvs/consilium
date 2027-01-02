import { Inject, Injectable, Logger } from '@nestjs/common';
import { type $ZodType, type output, safeParse } from 'zod/v4/core';
import { Clock } from '../../common/clock';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { AgentRunsRepository } from './agent-runs.repository';
import { BROKEN_PROBLEM, hasBroken, markBroken } from './broken-text';
import {
  type Effort,
  type LlmContent,
  LlmProvider,
  LlmRefusalError,
  type LlmResponse,
  type LlmTool,
  type LlmTurn,
  LlmUnavailableError,
  type LlmUsage,
  type ModelTier,
  NO_USAGE,
} from './llm.types';

export interface StructuredCall<T extends $ZodType> {
  userId: string;
  documentId?: string;
  conversationId?: string;
  /** The question being answered. */
  messageId?: string;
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

export interface AgentCall<T extends $ZodType> extends StructuredCall<T> {
  tools: LlmTool[];
  /** After this many rounds of tool calls the model has to answer. */
  maxToolRounds: number;
  /** After this long no more tool rounds or repairs are started. */
  maxDurationMs: number;
  runTool(name: string, args: unknown): Promise<Record<string, unknown>>;
  /** What is wrong with the answer; the model gets one chance to correct. */
  check(answer: output<T>): Promise<string | null>;
}

/** More calls than this in one round are refused, not run. */
const MAX_CALLS_PER_ROUND = 8;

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
    const { answer } = await this.invoke(call, {});
    if (!answer) {
      throw new LlmUnavailableError('unexpected tool call');
    }
    return answer.data;
  }

  /**
   * Lets the model call tools until it answers. Every round is one model
   * call with its own agent_runs row.
   */
  async agent<T extends $ZodType>(call: AgentCall<T>): Promise<output<T>> {
    const deadline = this.clock.now().getTime() + call.maxDurationMs;
    const inTime = () => this.clock.now().getTime() < deadline;
    const turns: LlmTurn[] = [];
    let rounds = 0;
    let repaired = false;
    for (;;) {
      const allowTools = rounds < call.maxToolRounds && inTime();
      const { answer, response } = await this.invoke(call, {
        tools: call.tools,
        turns: [...turns],
        allowTools,
      });
      turns.push({ kind: 'model', raw: response.raw });
      if (answer) {
        const problem =
          repaired || !inTime()
            ? null
            : hasBroken(answer.data)
              ? BROKEN_PROBLEM
              : await call.check(answer.data);
        if (!problem) {
          return answer.data;
        }
        repaired = true;
        turns.push({ kind: 'user', text: problem });
        continue;
      }
      if (!allowTools) {
        throw new LlmUnavailableError('tool call after the last round');
      }
      rounds += 1;
      const results = await Promise.all(
        (response.toolCalls ?? []).map(async ({ id, name, args }, index) => ({
          id,
          name,
          result:
            index < MAX_CALLS_PER_ROUND
              ? await call.runTool(name, args)
              : { error: 'too many calls at once' },
        })),
      );
      turns.push({ kind: 'tool_results', results });
    }
  }

  /** One model call: validated and recorded. No answer means tool calls. */
  private async invoke<T extends $ZodType>(
    call: StructuredCall<T>,
    round: { tools?: LlmTool[]; turns?: LlmTurn[]; allowTools?: boolean },
  ): Promise<{ response: LlmResponse; answer: { data: output<T> } | null }> {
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
        ...round,
      });
      model = response.model;
      usage = response.usage;
      if (response.failure) {
        throw response.failure;
      }
      if (response.toolCalls?.length) {
        const names = response.toolCalls.map(({ name }) => name);
        await this.record(call, model, 'ok', usage, started, null, names);
        return { response, answer: null };
      }
      // Never trust the vendor's schema support: validate every answer.
      const parsed = safeParse(call.schema, markBroken(response.output));
      if (!parsed.success) {
        throw new LlmUnavailableError('output does not match the schema');
      }
      await this.record(call, model, 'ok', usage, started, null);
      return { response, answer: { data: parsed.data } };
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
    toolCalls: string[] | null = null,
  ): Promise<void> {
    const durationMs = this.clock.now().getTime() - started;
    await this.runs.insert({
      userId: call.userId,
      documentId: call.documentId ?? null,
      conversationId: call.conversationId ?? null,
      messageId: call.messageId ?? null,
      agentId: call.agentId,
      model,
      status,
      ...usage,
      durationMs,
      toolCalls,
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
