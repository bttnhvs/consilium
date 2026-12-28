import { ApiError, GoogleGenAI } from '@google/genai';
import { EMBEDDING_DIMENSIONS } from '../../db/schema';
import {
  EmbeddingProvider,
  type EmbeddingResult,
  EmbeddingUnavailableError,
  type PassageInput,
} from './embedding.types';

/** The API accepts at most 100 texts per request. */
const BATCH_SIZE = 50;

/** Prompt formats from the Gemini embeddings guide (asymmetric retrieval). */
export function passagePrompt({ title, text }: PassageInput): string {
  return `title: ${title ?? 'none'} | text: ${text}`;
}
export function queryPrompt(query: string): string {
  return `task: search result | query: ${query}`;
}

/** Gemini embeddings (EMBEDDING_PROVIDER=gemini). Has a free tier. */
export class GeminiEmbeddingProvider extends EmbeddingProvider {
  /**
   * Measured with `pnpm eval:search` on gemini-embedding-2: unrelated
   * passages reach 0.67, right ones start at 0.71.
   */
  readonly minSimilarity = 0.69;
  private client: GoogleGenAI | null = null;

  constructor(private readonly apiKey: string | undefined) {
    super();
  }

  async embedPassages(
    model: string,
    passages: PassageInput[],
  ): Promise<EmbeddingResult> {
    const result: EmbeddingResult = { vectors: [], inputTokens: 0 };
    for (let i = 0; i < passages.length; i += BATCH_SIZE) {
      const batch = passages.slice(i, i + BATCH_SIZE).map(passagePrompt);
      // Background work: wait out per-minute limits.
      const part = await this.embed(model, batch, 60_000, 4);
      result.vectors.push(...part.vectors);
      result.inputTokens += part.inputTokens;
    }
    return result;
  }

  embedQuery(model: string, query: string): Promise<EmbeddingResult> {
    // Someone is waiting: give up early, the word search still answers.
    return this.embed(model, [queryPrompt(query)], 4_000, 1);
  }

  private async embed(
    model: string,
    texts: string[],
    timeout: number,
    attempts: number,
  ): Promise<EmbeddingResult> {
    try {
      const response = await this.getClient().models.embedContent({
        model,
        // One Content per text: a plain string list would be merged into a
        // single vector by this model.
        contents: texts.map((text) => ({ parts: [{ text }] })),
        config: {
          outputDimensionality: EMBEDDING_DIMENSIONS,
          httpOptions: {
            timeout,
            retryOptions: { attempts, initialDelay: 2, maxDelay: 30 },
          },
        },
      });
      const vectors = (response.embeddings ?? []).map((e) => e.values ?? []);
      if (
        vectors.length !== texts.length ||
        vectors.some((v) => v.length !== EMBEDDING_DIMENSIONS)
      ) {
        throw new EmbeddingUnavailableError('unexpected response shape');
      }
      return {
        vectors,
        inputTokens: response.usageMetadata?.promptTokenCount ?? 0,
      };
    } catch (error) {
      if (error instanceof EmbeddingUnavailableError) {
        throw error;
      }
      const reason =
        error instanceof ApiError ? `api ${error.status}` : 'error';
      throw new EmbeddingUnavailableError(reason, { cause: error });
    }
  }

  private getClient(): GoogleGenAI {
    if (!this.apiKey) {
      throw new EmbeddingUnavailableError('GEMINI_API_KEY not set');
    }
    this.client ??= new GoogleGenAI({ apiKey: this.apiKey });
    return this.client;
  }
}
