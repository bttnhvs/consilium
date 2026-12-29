import { Global, Module } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { AgentRunsRepository } from './agent-runs.repository';
import { AnthropicProvider } from './anthropic.provider';
import { FakeProvider } from './fake.provider';
import { GeminiProvider } from './gemini.provider';
import { LlmController } from './llm.controller';
import { LlmService } from './llm.service';
import { LlmProvider } from './llm.types';

export function createProvider(config: AppConfig): LlmProvider {
  switch (config.LLM_PROVIDER) {
    case 'gemini':
      return new GeminiProvider(
        config.GEMINI_API_KEY,
        config.LLM_REQUESTS_PER_MINUTE,
      );
    case 'anthropic':
      return new AnthropicProvider(config.ANTHROPIC_API_KEY);
    case 'fake':
      return new FakeProvider();
  }
}

@Global()
@Module({
  controllers: [LlmController],
  providers: [
    { provide: LlmProvider, useFactory: createProvider, inject: [APP_CONFIG] },
    LlmService,
    AgentRunsRepository,
    Clock,
  ],
  exports: [LlmService],
})
export class LlmModule {}
