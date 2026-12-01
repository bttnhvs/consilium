import { Controller, Get, Inject } from '@nestjs/common';
import type { AiProviderDto } from '@consilium/shared';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';

/** Tells the consent dialog which vendor will receive document content. */
@Controller('ai')
export class LlmController {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  @Get('provider')
  provider(): AiProviderDto {
    return { provider: this.config.LLM_PROVIDER };
  }
}
