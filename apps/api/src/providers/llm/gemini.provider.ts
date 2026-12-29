import {
  ApiError,
  type Content,
  FinishReason,
  FunctionCallingConfigMode,
  type GenerateContentParameters,
  type GenerateContentResponse,
  GoogleGenAI,
  ThinkingLevel,
} from '@google/genai';
import { RequestPacer } from './request-pacer';
import { geminiSchema } from './gemini-schema';
import {
  type Effort,
  LlmProvider,
  LlmRefusalError,
  type LlmRequest,
  type LlmResponse,
  type LlmTurn,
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

function toContent(turn: LlmTurn): Content {
  switch (turn.kind) {
    case 'model':
      // Unchanged: it carries the thought signatures the API asks back.
      return turn.raw as Content;
    case 'tool_results':
      return {
        role: 'user',
        parts: turn.results.map(({ id, name, result }) => ({
          functionResponse: { id, name, response: result },
        })),
      };
    case 'user':
      return { role: 'user', parts: [{ text: turn.text }] };
  }
}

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
      ...(request.turns ?? []).map(toContent),
    ],
    config: {
      systemInstruction: request.system,
      responseMimeType: 'application/json',
      responseJsonSchema: geminiSchema(request.schema),
      maxOutputTokens: request.maxTokens,
      thinkingConfig: { thinkingLevel: THINKING[request.effort] },
      ...(request.tools?.length && {
        tools: [
          {
            functionDeclarations: request.tools.map((tool) => ({
              name: tool.name,
              description: tool.description,
              parametersJsonSchema: geminiSchema(tool.parameters),
            })),
          },
        ],
        toolConfig: {
          functionCallingConfig: {
            mode:
              request.allowTools === false
                ? FunctionCallingConfigMode.NONE
                : FunctionCallingConfigMode.AUTO,
          },
        },
      }),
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
  const calls = (candidate?.content?.parts ?? []).flatMap((part, index) =>
    part.functionCall?.name
      ? [
          {
            id: part.functionCall.id ?? `call-${index}`,
            name: part.functionCall.name,
            args: part.functionCall.args ?? {},
          },
        ]
      : [],
  );
  const raw = candidate?.content;
  if (calls.length > 0) {
    return { ...base, output: null, failure: null, toolCalls: calls, raw };
  }
  const text = (candidate?.content?.parts ?? [])
    .map((part) => (part.thought ? '' : (part.text ?? '')))
    .join('');
  return { ...base, ...parseJson(text), raw };
}

/** Gemini API (LLM_PROVIDER=gemini, the default). Has a free tier. */
export class GeminiProvider extends LlmProvider {
  private client: GoogleGenAI | null = null;

  private readonly pacer: RequestPacer;

  constructor(
    private readonly apiKey: string | undefined,
    requestsPerMinute = 0,
  ) {
    super();
    this.pacer = new RequestPacer(requestsPerMinute);
  }

  async generate(request: LlmRequest): Promise<LlmResponse> {
    const client = this.getClient();
    await this.pacer.turn(request.model);
    try {
      const response = await client.models.generateContent(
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
