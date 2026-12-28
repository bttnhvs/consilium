import type { AiProvider } from '@consilium/shared';

/** Vendors that can turn text into vectors (EMBEDDING_PROVIDER). */
export const embeddingProviders = ['gemini', 'fake'] as const;
export type EmbeddingProviderId = (typeof embeddingProviders)[number] &
  AiProvider;

/** No embedding could be made; search falls back to words only. */
export class EmbeddingUnavailableError extends Error {
  constructor(reason: string, options?: { cause?: unknown }) {
    super(`Embedding unavailable: ${reason}`, options);
    this.name = 'EmbeddingUnavailableError';
  }
}

export interface PassageInput {
  title: string | null;
  text: string;
}

export interface EmbeddingResult {
  vectors: number[][];
  inputTokens: number;
}

/**
 * One embedding vendor. Passages and queries are separate methods because
 * retrieval models expect a different prompt for each side.
 */
export abstract class EmbeddingProvider {
  /**
   * Cosine similarity below which a passage does not count as a match.
   * Similarity scales differ per model, so each provider brings its own.
   */
  abstract readonly minSimilarity: number;

  abstract embedPassages(
    model: string,
    passages: PassageInput[],
  ): Promise<EmbeddingResult>;

  abstract embedQuery(model: string, query: string): Promise<EmbeddingResult>;
}
