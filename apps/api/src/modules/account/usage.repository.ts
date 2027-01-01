import { Inject, Injectable } from '@nestjs/common';
import { and, countDistinct, eq, gte, sql } from 'drizzle-orm';
import { DB, type Database } from '../../db/database.module';
import { agentRuns, dailyUsage } from '../../db/schema';
import { TIME_ZONE } from '../conversations/day';

export interface AgentUsage {
  agentId: string;
  tokens: number;
  calls: number;
  documents: number;
}

@Injectable()
export class UsageRepository {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Sums per step since the first day of a month (YYYY-MM-DD). */
  async sinceDay(userId: string, day: string): Promise<AgentUsage[]> {
    return this.db
      .select({
        agentId: agentRuns.agentId,
        tokens:
          sql<number>`sum(${agentRuns.inputTokens} + ${agentRuns.outputTokens})`.mapWith(
            Number,
          ),
        calls:
          sql<number>`count(*) filter (where ${agentRuns.status} = 'ok')`.mapWith(
            Number,
          ),
        documents: countDistinct(agentRuns.documentId),
      })
      .from(agentRuns)
      .where(
        and(
          eq(agentRuns.userId, userId),
          gte(
            agentRuns.createdAt,
            sql`${day}::timestamp at time zone ${TIME_ZONE}`,
          ),
        ),
      )
      .groupBy(agentRuns.agentId);
  }

  /** Answered questions per day; kept when a conversation is deleted. */
  async questionsSince(
    userId: string,
    day: string,
  ): Promise<{ day: string; questions: number }[]> {
    return this.db
      .select({ day: dailyUsage.day, questions: dailyUsage.questions })
      .from(dailyUsage)
      .where(and(eq(dailyUsage.userId, userId), gte(dailyUsage.day, day)));
  }
}
