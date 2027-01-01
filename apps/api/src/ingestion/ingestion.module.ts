import {
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { PgBoss } from 'pg-boss';
import { Clock } from '../common/clock';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { AccountModule } from '../modules/account/account.module';
import { AccountService } from '../modules/account/account.service';
import { DocumentsModule } from '../modules/documents/documents.module';
import { JOB_QUEUE, QUEUES } from '../providers/queue/queue.module';
import { DocumentChunksRepository } from '../modules/documents/document-chunks.repository';
import { DocumentQueue } from '../modules/documents/documents.service';
import { EmbeddingService } from '../providers/embedding/embedding.service';
import { TIME_ZONE } from '../modules/conversations/day';
import { InsightsModule } from '../modules/insights/insights.module';
import { InsightsService } from '../modules/insights/insights.service';
import { LabsBuilder } from '../modules/labs/labs-builder';
import { LabsModule } from '../modules/labs/labs.module';
import { DocumentIndexer, type IndexJob } from './document-indexer';
import { DocumentProcessor, type ProcessJob } from './document-processor';
import { UsersRepository } from '../modules/auth/users.repository';
import { ModelExtraction, ModelTranscription } from './model-steps';
import { ExtractionStep, TranscriptionStep } from './steps';

const MONDAY_MORNING = '0 6 * * 1';

/**
 * Consumes the background jobs. Runs inside the API process locally
 * (WORKER_MODE=inline) or in the separate worker entry point.
 */
@Injectable()
export class DocumentWorker implements OnApplicationBootstrap {
  private readonly logger = new Logger(DocumentWorker.name);

  constructor(
    @Inject(JOB_QUEUE) private readonly boss: PgBoss,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly processor: DocumentProcessor,
    private readonly indexer: DocumentIndexer,
    private readonly labs: LabsBuilder,
    private readonly insights: InsightsService,
    private readonly chunks: DocumentChunksRepository,
    private readonly queue: DocumentQueue,
    private readonly embeddings: EmbeddingService,
    private readonly accounts: AccountService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    // Nothing is uploaded in the demo, and a quiet database can sleep.
    if (this.config.WORKER_MODE === 'off' || this.config.DEMO_MODE === 'on') {
      return;
    }
    const { name, retryLimit } = QUEUES.documentProcess;
    await this.boss.work<ProcessJob>(
      name,
      { batchSize: 1, localConcurrency: 2 },
      async ([job]) => {
        if (!job) return;
        await this.processor.process(job.data, {
          final: job.retryCount >= retryLimit,
        });
      },
    );
    await this.boss.work<IndexJob>(
      QUEUES.documentIndex.name,
      { batchSize: 1 },
      async ([job]) => {
        if (job) await this.indexer.complete(job.data);
      },
    );
    await this.boss.work<{ userId: string }>(
      QUEUES.insightRefresh.name,
      { batchSize: 1 },
      async ([job]) => {
        if (job) await this.insights.refreshLabs(job.data.userId);
      },
    );
    await this.boss.work<{ userId: string }>(
      QUEUES.accountPurge.name,
      { batchSize: 1 },
      async ([job]) => {
        if (job) await this.accounts.purgeFiles(job.data.userId);
      },
    );
    const digest = QUEUES.weeklyDigest.name;
    await this.boss.work(digest, { batchSize: 1 }, async () => {
      const users = await this.insights.makeDigests();
      this.logger.log({ users }, 'Weekly digests made');
    });
    await this.boss.schedule(digest, MONDAY_MORNING, null, { tz: TIME_ZONE });
    // Catches up when nothing ran on Monday morning.
    await this.boss.send(digest, null, { singletonKey: 'start' });
    this.logger.log({ queue: name }, 'Document worker started');
    await this.enqueueMissing();
    await this.labs.rebuildOutdated();
  }

  /**
   * Catches up at start: documents from before search existed, a changed
   * embedding model, or vectors that never got made.
   */
  private async enqueueMissing(): Promise<void> {
    const missing = await this.chunks.documentsToIndex(
      this.embeddings.model,
      this.embeddings.providerId,
    );
    for (const { userId, documentId } of missing) {
      await this.queue.enqueueIndex(userId, documentId);
    }
    if (missing.length > 0) {
      this.logger.log({ documents: missing.length }, 'Indexing queued');
    }
  }
}

@Module({
  imports: [AccountModule, DocumentsModule, InsightsModule, LabsModule],
  providers: [
    DocumentProcessor,
    DocumentIndexer,
    DocumentWorker,
    Clock,
    UsersRepository,
    { provide: TranscriptionStep, useClass: ModelTranscription },
    { provide: ExtractionStep, useClass: ModelExtraction },
  ],
  exports: [DocumentIndexer],
})
export class IngestionModule {}
