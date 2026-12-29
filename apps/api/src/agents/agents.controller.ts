import { Controller, Get } from '@nestjs/common';
import type { AgentDto } from '@consilium/shared';
import { SPECIALISTS } from './specialists';

@Controller('agents')
export class AgentsController {
  /** The specialists as the UI shows them; prompts stay on the server. */
  @Get()
  list(): AgentDto[] {
    return SPECIALISTS.map(({ id, color, text }) => ({ id, color, text }));
  }
}
