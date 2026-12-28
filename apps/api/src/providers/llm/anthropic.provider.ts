import Anthropic from '@anthropic-ai/sdk';
import {
  type LlmContent,
  LlmProvider,
  LlmRefusalError,
  type LlmRequest,
  type LlmResponse,
  type LlmTurn,
  LlmUnavailableError,
  parseJson,
} from './llm.types';
import { toJSONSchema } from 'zod/v4/core';
import { structuredOutput } from './output-format';

/** Server-side fallback on a refusal (server-defined per model). */
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

function toBlock(part: LlmContent): Anthropic.Beta.BetaContentBlockParam {
  return part.kind === 'text'
    ? { type: 'text', text: part.text }
    : {
        type: 'document',
        source: {
          type: 'base64',
          media_type: 'application/pdf',
          data: part.data.toString('base64'),
        },
      };
}

function toMessage(turn: LlmTurn): Anthropic.Beta.BetaMessageParam {
  switch (turn.kind) {
    case 'model':
      return {
        role: 'assistant',
        content: turn.raw as Anthropic.Beta.BetaContentBlockParam[],
      };
    case 'tool_results':
      return {
        role: 'user',
        content: turn.results.map(({ id, result }) => ({
          type: 'tool_result',
          tool_use_id: id,
          content: JSON.stringify(result),
        })),
      };
    case 'user':
      return { role: 'user', content: turn.text };
  }
}

/** Claude API (LLM_PROVIDER=anthropic). Paid; off by default. */
export class AnthropicProvider extends LlmProvider {
  private client: Anthropic | null = null;

  constructor(private readonly apiKey: string | undefined) {
    super();
  }

  async generate(request: LlmRequest): Promise<LlmResponse> {
    const response = await this.call(request);
    const base = {
      model: response.model,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheWriteTokens: response.usage.cache_creation_input_tokens ?? 0,
      },
    };
    if (response.stop_reason === 'refusal') {
      const category = response.stop_details?.category ?? null;
      return { ...base, output: null, failure: new LlmRefusalError(category) };
    }
    if (response.stop_reason === 'max_tokens') {
      const failure = new LlmUnavailableError('output truncated');
      return { ...base, output: null, failure };
    }
    const raw = response.content;
    const toolCalls = raw.flatMap((block) =>
      block.type === 'tool_use'
        ? [{ id: block.id, name: block.name, args: block.input }]
        : [],
    );
    if (toolCalls.length > 0) {
      return { ...base, output: null, failure: null, toolCalls, raw };
    }
    const text = raw
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join('');
    return { ...base, ...parseJson(text), raw };
  }

  private async call(request: LlmRequest) {
    try {
      return await this.getClient().beta.messages.create({
        model: request.model,
        max_tokens: request.maxTokens,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        // Cached prefix: the system prompt is identical for every call of
        // this agent (no dates, ids or user data in it).
        system: [
          {
            type: 'text',
            text: request.system,
            cache_control: { type: 'ephemeral' },
          },
        ],
        messages: [
          { role: 'user', content: request.content.map(toBlock) },
          ...(request.turns ?? []).map(toMessage),
        ],
        ...(request.tools?.length && {
          tools: request.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            input_schema: toJSONSchema(
              tool.parameters,
            ) as Anthropic.Beta.BetaTool.InputSchema,
          })),
          tool_choice: {
            type:
              request.allowTools === false
                ? ('none' as const)
                : ('auto' as const),
          },
        }),
        output_config: {
          effort: request.effort,
          format: structuredOutput(request.schema),
        },
      });
    } catch (error) {
      if (error instanceof Anthropic.APIError) {
        // Rate limits, overload, 5xx, auth and connection problems.
        throw new LlmUnavailableError(`api ${error.status ?? 'connection'}`, {
          cause: error,
        });
      }
      throw error;
    }
  }

  private getClient(): Anthropic {
    if (!this.apiKey) {
      throw new LlmUnavailableError('ANTHROPIC_API_KEY not set');
    }
    this.client ??= new Anthropic({
      apiKey: this.apiKey,
      // The queue retries whole jobs with backoff; one quick SDK retry here.
      maxRetries: 1,
      timeout: 120_000,
    });
    return this.client;
  }
}
