import { AI_CONSENT_VERSION } from '@consilium/shared';
import type { Clock } from '../../common/clock';
import type { AppConfig } from '../../config/config.module';
import type { AgentRunsRepository } from '../llm/agent-runs.repository';
import { EmbeddingService } from './embedding.service';
import {
  type EmbeddingProvider,
  EmbeddingUnavailableError,
} from './embedding.types';
import { FakeEmbeddingProvider } from './fake-embedding.provider';

function setup(
  config: Partial<AppConfig> = {},
  provider: EmbeddingProvider = new FakeEmbeddingProvider(),
) {
  const insert = vi.fn().mockResolvedValue(undefined);
  const embedQuery = vi.spyOn(provider, 'embedQuery');
  const service = new EmbeddingService(
    { EMBEDDING_PROVIDER: 'fake', ...config } as AppConfig,
    provider,
    { insert } as unknown as AgentRunsRepository,
    { now: () => new Date(0) } as Clock,
  );
  return { service, insert, embedQuery };
}

describe('EmbeddingService', () => {
  it('embeds a repeated query once', async () => {
    const { service, embedQuery, insert } = setup();
    await service.query('user-1', 'ferritin');
    await service.query('user-1', ' Ferritin ');
    expect(embedQuery).toHaveBeenCalledTimes(1);
    expect(insert).toHaveBeenCalledTimes(1);
  });

  it('records a failed call without the query text', async () => {
    const { service, insert, embedQuery } = setup();
    embedQuery.mockRejectedValue(new Error('secret query'));
    await expect(service.query('user-1', 'secret query')).rejects.toThrow(
      EmbeddingUnavailableError,
    );
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'error', agentId: 'search.embed' }),
    );
    expect(JSON.stringify(insert.mock.calls)).not.toContain('secret query');
  });

  it('is unavailable without a configured model', async () => {
    const { service } = setup({ EMBEDDING_PROVIDER: 'gemini' });
    await expect(service.query('user-1', 'x')).rejects.toThrow(
      /EMBEDDING_MODEL/,
    );
  });

  it('needs consent for its own vendor, not just any', () => {
    const { service } = setup({ EMBEDDING_PROVIDER: 'gemini' });
    const at = new Date();
    expect(
      service.allowedFor({
        aiConsentAt: at,
        aiConsentProvider: 'gemini',
        aiConsentVersion: AI_CONSENT_VERSION,
      }),
    ).toBe(true);
    expect(
      service.allowedFor({
        aiConsentAt: at,
        aiConsentProvider: 'anthropic',
        aiConsentVersion: AI_CONSENT_VERSION,
      }),
    ).toBe(false);
  });
});
