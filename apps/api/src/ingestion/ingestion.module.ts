import {
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Extraction } from '@consilium/shared';
import type { PgBoss } from 'pg-boss';
import { Clock } from '../common/clock';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import { DocumentsModule } from '../modules/documents/documents.module';
import { JOB_QUEUE, QUEUES } from '../providers/queue/queue.module';
import { DocumentProcessor, type ProcessJob } from './document-processor';
import {
  AiUnavailableError,
  ExtractionStep,
  type TranscribedPage,
  TranscriptionStep,
} from './steps';

/** Until the Claude steps exist, processing ends in "AI unavailable". */
@Injectable()
class UnavailableTranscription extends TranscriptionStep {
  async transcribe(): Promise<TranscribedPage[]> {
    throw new AiUnavailableError();
  }
}

@Injectable()
class UnavailableExtraction extends ExtractionStep {
  async extract(): Promise<Extraction> {
    throw new AiUnavailableError();
  }
}

/**
 * Consumes document.process jobs. Runs inside the API process locally
 * (WORKER_MODE=inline) or in the separate worker entry point.
 */
@Injectable()
export class DocumentWorker implements OnApplicationBootstrap {
  private readonly logger = new Logger(DocumentWorker.name);

  constructor(
    @Inject(JOB_QUEUE) private readonly boss: PgBoss,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly processor: DocumentProcessor,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.WORKER_MODE === 'off') {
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
    this.logger.log({ queue: name }, 'Document worker started');
  }
}

@Module({
  imports: [DocumentsModule],
  providers: [
    DocumentProcessor,
    DocumentWorker,
    Clock,
    { provide: TranscriptionStep, useClass: UnavailableTranscription },
    { provide: ExtractionStep, useClass: UnavailableExtraction },
  ],
})
export class IngestionModule {}
