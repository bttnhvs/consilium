import {
  ApiError,
  FinishReason,
  type GenerateContentParameters,
  type GenerateContentResponse,
  GoogleGenAI,
  ThinkingLevel,
} from '@google/genai';
import { geminiSchema } from './gemini-schema';
import {
  type Effort,
  LlmProvider,
  LlmRefusalError,
  type LlmRequest,
  type LlmResponse,
  LlmUnavailableError,
  parseJson,
} from './llm.types';

const THINKING: Record<Effort, ThinkingLevel> = {
  low: ThinkingLevel.LOW,
  medium: ThinkingLevel.MEDIUM,
  high: ThinkingLevel.HIGH,
};

/** The model declined the content; the same input will be declined again. */
const REFUSALS = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
]);

export function geminiRequest(request: LlmRequest): GenerateContentParameters {
  return {
    model: request.model,
    contents: [
      {
        role: 'user',
        parts: request.content.map((part) =>
          part.kind === 'text'
            ? { text: part.text }
            : {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: part.data.toString('base64'),
                },
              },
        ),
      },
    ],
    config: {
      systemInstruction: request.system,
      responseMimeType: 'application/json',
      responseJsonSchema: geminiSchema(request.schema),
      maxOutputTokens: request.maxTokens,
      thinkingConfig: { thinkingLevel: THINKING[request.effort] },
    },
  };
}

export function geminiResponse(
  model: string,
  response: GenerateContentResponse,
): LlmResponse {
  const meta = response.usageMetadata;
  const cached = meta?.cachedContentTokenCount ?? 0;
  const base = {
    model: response.modelVersion ?? model,
    usage: {
      // promptTokenCount includes cached tokens; agent_runs keeps them apart.
      inputTokens: Math.max(0, (meta?.promptTokenCount ?? 0) - cached),
      outputTokens:
        (meta?.candidatesTokenCount ?? 0) + (meta?.thoughtsTokenCount ?? 0),
      cacheReadTokens: cached,
      cacheWriteTokens: 0,
    },
  };
  const candidate = response.candidates?.[0];
  const reason = candidate?.finishReason;
  const blocked = response.promptFeedback?.blockReason;
  if (blocked || (reason && REFUSALS.has(reason))) {
    const failure = new LlmRefusalError(blocked ?? reason ?? null);
    return { ...base, output: null, failure };
  }
  if (reason !== FinishReason.STOP) {
    const failure = new LlmUnavailableError(`finish ${reason ?? 'missing'}`);
    return { ...base, output: null, failure };
  }
  const text = (candidate?.content?.parts ?? [])
    .map((part) => (part.thought ? '' : (part.text ?? '')))
    .join('');
  return { ...base, ...parseJson(text) };
}

/** Gemini API (LLM_PROVIDER=gemini, the default). Has a free tier. */
export class GeminiProvider extends LlmProvider {
  private client: GoogleGenAI | null = null;

  constructor(private readonly apiKey: string | undefined) {
    super();
  }

  async generate(request: LlmRequest): Promise<LlmResponse> {
    try {
      const response = await this.getClient().models.generateContent(
        geminiRequest(request),
      );
      return geminiResponse(request.model, response);
    } catch (error) {
      if (error instanceof ApiError) {
        throw new LlmUnavailableError(`api ${error.status}`, { cause: error });
      }
      throw error;
    }
  }

  private getClient(): GoogleGenAI {
    if (!this.apiKey) {
      throw new LlmUnavailableError('GEMINI_API_KEY not set');
    }
    this.client ??= new GoogleGenAI({
      apiKey: this.apiKey,
      httpOptions: {
        timeout: 120_000,
        // The free tier limits requests per minute: wait out short 429s
        // here, so one busy page does not restart the whole document.
        retryOptions: { attempts: 4, initialDelay: 2, maxDelay: 30 },
      },
    });
    return this.client;
  }
}
