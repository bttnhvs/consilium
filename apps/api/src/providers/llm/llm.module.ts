import { Global, Module } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { AgentRunsRepository } from './agent-runs.repository';
import { LlmService } from './llm.service';

@Global()
@Module({
  providers: [LlmService, AgentRunsRepository, Clock],
  exports: [LlmService],
})
export class LlmModule {}
