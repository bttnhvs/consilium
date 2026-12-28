import { Global, Module } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { AgentRunsRepository } from '../llm/agent-runs.repository';
import { EmbeddingService } from './embedding.service';
import { EmbeddingProvider } from './embedding.types';
import { FakeEmbeddingProvider } from './fake-embedding.provider';
import { GeminiEmbeddingProvider } from './gemini-embedding.provider';

export function createEmbeddingProvider(config: AppConfig): EmbeddingProvider {
  switch (config.EMBEDDING_PROVIDER) {
    case 'gemini':
      return new GeminiEmbeddingProvider(config.GEMINI_API_KEY);
    case 'fake':
      return new FakeEmbeddingProvider();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: EmbeddingProvider,
      useFactory: createEmbeddingProvider,
      inject: [APP_CONFIG],
    },
    EmbeddingService,
    AgentRunsRepository,
    Clock,
  ],
  exports: [EmbeddingService],
})
export class EmbeddingModule {}
