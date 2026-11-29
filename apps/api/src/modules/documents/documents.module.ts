import { Inject, Injectable, Module } from '@nestjs/common';
import type { PgBoss } from 'pg-boss';
import { Clock } from '../../common/clock';
import { JOB_QUEUE, QUEUES } from '../../providers/queue/queue.module';
import { DocumentEvents } from './document-events.service';
import { DocumentPagesRepository } from './document-pages.repository';
import { DocumentsController } from './documents.controller';
import { DocumentsRepository } from './documents.repository';
import { DocumentQueue, DocumentsService } from './documents.service';

@Injectable()
class PgBossDocumentQueue extends DocumentQueue {
  constructor(@Inject(JOB_QUEUE) private readonly boss: PgBoss) {
    super();
  }

  async enqueue(
    userId: string,
    documentId: string,
    reprocess = false,
  ): Promise<void> {
    // Job data is ids only; the worker loads everything else itself.
    await this.boss.send(
      QUEUES.documentProcess.name,
      { userId, documentId, reprocess },
      { singletonKey: documentId },
    );
  }
}

@Module({
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    DocumentsRepository,
    DocumentPagesRepository,
    DocumentEvents,
    Clock,
    { provide: DocumentQueue, useClass: PgBossDocumentQueue },
  ],
  exports: [DocumentsRepository, DocumentPagesRepository, DocumentEvents],
})
export class DocumentsModule {}
