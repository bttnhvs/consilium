import { Inject, Injectable } from '@nestjs/common';
import { DB, type Database } from '../../db/database.module';
import { agentRuns, type NewAgentRunRow } from '../../db/schema';

/** Metrics only: model, tokens, duration, status. Never content. */
@Injectable()
export class AgentRunsRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  async insert(values: NewAgentRunRow & { userId: string }): Promise<void> {
    await this.db.insert(agentRuns).values(values);
  }
}
