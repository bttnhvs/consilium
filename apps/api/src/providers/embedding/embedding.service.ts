import { Inject, Injectable, Logger } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import type { UserRow } from '../../db/schema';
import { consentAt } from '../../modules/auth/ai-consent';
import { AgentRunsRepository } from '../llm/agent-runs.repository';
import {
  EmbeddingProvider,
  type EmbeddingProviderId,
  type EmbeddingResult,
  EmbeddingUnavailableError,
  type PassageInput,
} from './embedding.types';

const QUERY_CACHE_SIZE = 200;

/**
 * The single place the app makes embeddings. Writes an agent_runs row per
 * call (metrics only) and keeps recent query vectors in memory, so typing,
 * paging back or changing a filter does not spend the free quota again.
 */
@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly queryCache = new Map<string, number[]>();

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly provider: EmbeddingProvider,
    private readonly runs: AgentRunsRepository,
    private readonly clock: Clock,
  ) {}

  get providerId(): EmbeddingProviderId {
    return this.config.EMBEDDING_PROVIDER;
  }

  /** Stored next to each vector; null when no model is configured. */
  get model(): string | null {
    return this.providerId === 'fake'
      ? 'fake'
      : (this.config.EMBEDDING_MODEL ?? null);
  }

  get minSimilarity(): number {
    return this.provider.minSimilarity;
  }

  /** Text may go to this vendor only if the user agreed to this vendor. */
  allowedFor(user: Pick<UserRow, 'aiConsentAt' | 'aiConsentProvider'>) {
    return consentAt(user, this.providerId) !== null;
  }

  passages(
    userId: string,
    documentId: string,
    passages: PassageInput[],
  ): Promise<number[][]> {
    return this.run('ingestion.embed', userId, documentId, (model) =>
      this.provider.embedPassages(model, passages),
    );
  }

  async query(userId: string, query: string): Promise<number[]> {
    const key = query.trim().toLowerCase();
    const cached = this.queryCache.get(key);
    if (cached) {
      return cached;
    }
    const [vector] = await this.run('search.embed', userId, null, (model) =>
      this.provider.embedQuery(model, query),
    );
    if (!vector) {
      throw new EmbeddingUnavailableError('empty response');
    }
    if (this.queryCache.size >= QUERY_CACHE_SIZE) {
      const [oldest] = this.queryCache.keys();
      if (oldest !== undefined) this.queryCache.delete(oldest);
    }
    this.queryCache.set(key, vector);
    return vector;
  }

  private async run(
    agentId: string,
    userId: string,
    documentId: string | null,
    call: (model: string) => Promise<EmbeddingResult>,
  ): Promise<number[][]> {
    const model = this.model;
    if (!model) {
      throw new EmbeddingUnavailableError('EMBEDDING_MODEL not set');
    }
    const started = this.clock.now().getTime();
    const record = async (inputTokens: number, error: string | null) => {
      const status = error ? 'error' : 'ok';
      const durationMs = this.clock.now().getTime() - started;
      await this.runs.insert({
        userId,
        documentId,
        agentId,
        model,
        status,
        inputTokens,
        durationMs,
        error,
      });
      this.logger.log(
        { agentId, documentId, model, status, durationMs, inputTokens },
        'Embedding call',
      );
    };
    let result: EmbeddingResult;
    try {
      result = await call(model);
    } catch (error) {
      const failure =
        error instanceof EmbeddingUnavailableError
          ? error
          : new EmbeddingUnavailableError('unexpected', { cause: error });
      await record(0, failure.name).catch(() => undefined);
      throw failure;
    }
    await record(result.inputTokens, null);
    return result.vectors;
  }
}
