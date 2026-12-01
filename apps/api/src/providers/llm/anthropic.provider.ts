import Anthropic from '@anthropic-ai/sdk';
import {
  type LlmContent,
  LlmProvider,
  LlmRefusalError,
  type LlmRequest,
  type LlmResponse,
  LlmUnavailableError,
  parseJson,
} from './llm.types';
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
    const text = response.content
      .map((block) => (block.type === 'text' ? block.text : ''))
      .join('');
    return { ...base, ...parseJson(text) };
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
        messages: [{ role: 'user', content: request.content.map(toBlock) }],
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
