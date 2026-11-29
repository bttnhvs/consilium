import { Injectable, Logger } from '@nestjs/common';
import type { Extraction, FailureCode } from '@consilium/shared';
import { Clock } from '../common/clock';
import type { DocumentRow, NewDocumentRow } from '../db/schema';
import { DocumentEvents } from '../modules/documents/document-events.service';
import { DocumentPagesRepository } from '../modules/documents/document-pages.repository';
import { DocumentsRepository } from '../modules/documents/documents.repository';
import { StorageProvider } from '../providers/storage/storage.provider';
import {
  AiUnavailableError,
  ExtractionStep,
  PermanentProcessingError,
  TranscriptionStep,
} from './steps';

export interface ProcessJob {
  userId: string;
  documentId: string;
  /** Run again even if the document is already ready. */
  reprocess?: boolean;
}

export interface Attempt {
  /** True on the last attempt the queue will make. */
  final: boolean;
}

/** Machine values for the filterable columns; user corrections live apart. */
export function columnsFromExtraction(
  extraction: Extraction,
): Partial<NewDocumentRow> {
  return {
    title: extraction.title.value,
    docType: extraction.docType.value,
    specialty: extraction.specialty.value,
    documentDate: extraction.documentDate.value,
    institution: extraction.institution.value,
    doctor: extraction.doctor.value,
    language: extraction.language.value,
    summary: extraction.summary,
    extraction,
  };
}

/**
 * Runs one document through transcription and extraction
 * (docs/ARCHITECTURE.md, Dokumentum-feldolgozás). Idempotent: pages are
 * replaced, columns overwritten, user corrections never touched, and a
 * document that is already ready is skipped unless reprocessing.
 */
@Injectable()
export class DocumentProcessor {
  private readonly logger = new Logger(DocumentProcessor.name);

  constructor(
    private readonly documents: DocumentsRepository,
    private readonly pages: DocumentPagesRepository,
    private readonly storage: StorageProvider,
    private readonly events: DocumentEvents,
    private readonly transcription: TranscriptionStep,
    private readonly extraction: ExtractionStep,
    private readonly clock: Clock,
  ) {}

  async process(job: ProcessJob, attempt: Attempt): Promise<void> {
    const { userId, documentId } = job;
    const document = await this.documents.findById(userId, documentId);
    if (!document) {
      return; // deleted while queued
    }
    if (document.status === 'ready' && !job.reprocess) {
      return;
    }

    const started = this.clock.now().getTime();
    try {
      await this.set(userId, documentId, {
        status: 'processing',
        processingStep: 'transcribing',
        processedPages: 0,
        failureCode: null,
      });
      const pdf = await this.storage.get(document.storageKey);
      const context = { userId, document };

      const pages = await this.transcription.transcribe(
        context,
        pdf,
        async (done) => {
          await this.set(userId, documentId, { processedPages: done });
        },
      );
      await this.pages.replace(userId, documentId, pages);

      await this.set(userId, documentId, { processingStep: 'extracting' });
      const extraction = await this.extraction.extract(context, pages);

      await this.set(userId, documentId, {
        ...columnsFromExtraction(extraction),
        status: 'ready',
        processingStep: null,
        processedAt: this.clock.now(),
      });
      this.logger.log(
        {
          documentId,
          pages: pages.length,
          durationMs: this.clock.now().getTime() - started,
        },
        'Document processed',
      );
    } catch (error) {
      await this.handleFailure(userId, documentId, error, attempt);
    }
  }

  private async handleFailure(
    userId: string,
    documentId: string,
    error: unknown,
    attempt: Attempt,
  ): Promise<void> {
    const errorName = error instanceof Error ? error.name : 'unknown';
    if (error instanceof PermanentProcessingError) {
      await this.fail(userId, documentId, error.code);
      this.logger.warn({ documentId, code: error.code }, 'Processing failed');
      return; // no retry: the input will not change
    }
    if (attempt.final) {
      const code: FailureCode =
        error instanceof AiUnavailableError
          ? 'ai_unavailable'
          : 'internal_error';
      await this.fail(userId, documentId, code);
      this.logger.error({ documentId, code, errorName }, 'Processing gave up');
      return;
    }
    this.logger.warn({ documentId, errorName }, 'Processing will retry');
    await this.set(userId, documentId, { processingStep: 'queued' });
    throw error; // let the queue retry with backoff
  }

  private fail(userId: string, documentId: string, code: FailureCode) {
    return this.set(userId, documentId, {
      status: 'failed',
      processingStep: null,
      failureCode: code,
    });
  }

  /** Updates the row and tells the user's open pages. */
  private async set(
    userId: string,
    documentId: string,
    values: Partial<NewDocumentRow>,
  ): Promise<DocumentRow | undefined> {
    const row = await this.documents.update(userId, documentId, values);
    if (row) {
      await this.events.publish(userId, row);
    }
    return row;
  }
}
