import {
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { PgBoss } from 'pg-boss';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';

export const JOB_QUEUE = Symbol('JOB_QUEUE');

/** Queue names and their retry policy (jobs must be safe to retry). */
export const QUEUES = {
  documentProcess: {
    name: 'document.process',
    /** Two retries after the first attempt: three attempts in total. */
    retryLimit: 2,
    retryDelay: 15,
    retryBackoff: true,
  },
  /** Brings insights up to date after a correction or a deletion. */
  insightRefresh: {
    name: 'insight.refresh',
    retryLimit: 3,
    retryDelay: 15,
    retryBackoff: true,
  },
  /** Last week's readings in one insight (docs/ARCHITECTURE.md). */
  weeklyDigest: {
    name: 'digest.weekly',
    retryLimit: 3,
    retryDelay: 60,
    retryBackoff: true,
  },
  /** Deletes the files of a deleted account. */
  accountPurge: {
    name: 'account.purge',
    retryLimit: 10,
    retryDelay: 60,
    retryBackoff: true,
  },
  /** Fills in missing vectors; patient, because it waits for a free quota. */
  documentIndex: {
    name: 'document.index',
    retryLimit: 6,
    retryDelay: 60,
    retryBackoff: true,
  },
} as const;

@Injectable()
class QueueLifecycle implements OnApplicationShutdown {
  constructor(@Inject(JOB_QUEUE) private readonly boss: PgBoss) {}

  async onApplicationShutdown(): Promise<void> {
    // Let running jobs finish (they are idempotent if they do not).
    await this.boss.stop({ graceful: true, timeout: 20_000 });
  }
}

/**
 * pg-boss: a job queue stored in Postgres, so no Redis is needed
 * (docs/ARCHITECTURE.md). Jobs survive restarts and are retried with
 * backoff; the API enqueues, the worker (same codebase) consumes.
 */
@Global()
@Module({
  providers: [
    {
      provide: JOB_QUEUE,
      inject: [APP_CONFIG],
      useFactory: async (config: AppConfig): Promise<PgBoss> => {
        const logger = new Logger('JobQueue');
        const boss = new PgBoss({
          connectionString: config.DATABASE_URL,
          schema: 'pgboss',
          application_name: 'consilium-queue',
          max: 5,
          // The demo enqueues nothing: let its database sleep.
          ...(config.DEMO_MODE === 'on' && {
            supervise: false,
            schedule: false,
          }),
        });
        boss.on('error', (error: unknown) =>
          logger.error(
            { errorName: error instanceof Error ? error.name : 'unknown' },
            'Queue error',
          ),
        );
        await boss.start();
        for (const { name, ...policy } of Object.values(QUEUES)) {
          await boss.createQueue(name, policy);
        }
        return boss;
      },
    },
    QueueLifecycle,
  ],
  exports: [JOB_QUEUE],
})
export class QueueModule {}
