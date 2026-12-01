import type { $ZodType } from 'zod/v4/core';

export type ModelTier = 'fast' | 'standard' | 'deep';
export type Effort = 'low' | 'medium' | 'high';

/** The provider or its configuration failed; the job may retry. */
export class LlmUnavailableError extends Error {
  constructor(reason: string, options?: { cause?: unknown }) {
    super(`LLM unavailable: ${reason}`, options);
    this.name = 'LlmUnavailableError';
  }
}

/** The model (and its fallback, if any) declined; retrying will not help. */
export class LlmRefusalError extends Error {
  constructor(readonly category: string | null) {
    super('LLM declined the request');
    this.name = 'LlmRefusalError';
  }
}

/** Provider-neutral input; each provider maps it to its own format. */
export type LlmContent =
  { kind: 'text'; text: string } | { kind: 'pdf'; data: Buffer };

export interface LlmRequest {
  agentId: string;
  model: string;
  effort: Effort;
  system: string;
  content: LlmContent[];
  schema: $ZodType;
  maxTokens: number;
}

export interface LlmUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export const NO_USAGE: LlmUsage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

/**
 * What came back, good or bad. `failure` is set instead of throwing once the
 * provider answered, so tokens spent on a bad answer are still recorded.
 */
export interface LlmResponse {
  model: string;
  usage: LlmUsage;
  /** Parsed JSON, not yet validated; LlmService checks it with Zod. */
  output: unknown;
  failure: LlmUnavailableError | LlmRefusalError | null;
}

/** One model vendor. Throws when no answer came back at all. */
export abstract class LlmProvider {
  abstract generate(request: LlmRequest): Promise<LlmResponse>;
}

/** JSON text -> value, or a failure when it is not JSON. */
export function parseJson(
  text: string,
): Pick<LlmResponse, 'output' | 'failure'> {
  try {
    return { output: JSON.parse(text) as unknown, failure: null };
  } catch {
    // The parse error quotes the text, so it is deliberately not kept.
    return {
      output: null,
      failure: new LlmUnavailableError('output is not JSON'),
    };
  }
}
