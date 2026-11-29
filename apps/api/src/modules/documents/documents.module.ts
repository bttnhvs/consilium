import { Injectable, Module } from '@nestjs/common';
import { Clock } from '../../common/clock';
import { DocumentsController } from './documents.controller';
import { DocumentsRepository } from './documents.repository';
import { DocumentQueue, DocumentsService } from './documents.service';

/** Placeholder until the processing worker exists: documents stay queued. */
@Injectable()
class NoopDocumentQueue extends DocumentQueue {
  async enqueue(): Promise<void> {
    return undefined;
  }
}

@Module({
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    DocumentsRepository,
    Clock,
    { provide: DocumentQueue, useClass: NoopDocumentQueue },
  ],
  exports: [DocumentsRepository],
})
export class DocumentsModule {}
