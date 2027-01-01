import { Inject, Injectable, Logger } from '@nestjs/common';
import type {
  DocType,
  DocumentOverrides,
  EditableField,
  Extraction,
  FailureCode,
  Specialty,
} from '@consilium/shared';
import { Clock } from '../common/clock';
import { APP_CONFIG, type AppConfig } from '../config/config.module';
import type { DocumentRow, NewDocumentRow } from '../db/schema';
import { DocumentEvents } from '../modules/documents/document-events.service';
import { DocumentPagesRepository } from '../modules/documents/document-pages.repository';
import { DocumentsRepository } from '../modules/documents/documents.repository';
import { DocumentQueue } from '../modules/documents/documents.service';
import { consentAt } from '../modules/auth/ai-consent';
import { UsersRepository } from '../modules/auth/users.repository';
import { EmbeddingUnavailableError } from '../providers/embedding/embedding.types';
import { StorageProvider } from '../providers/storage/storage.provider';
import { InsightsService } from '../modules/insights/insights.service';
import { LabsBuilder } from '../modules/labs/labs-builder';
import { DocumentIndexer } from './document-indexer';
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

/**
 * The filterable columns hold the effective value: the user's correction
 * where there is one, otherwise the extracted value. The machine output
 * itself is kept unchanged in `extraction`.
 */
export function columnsFromExtraction(
  extraction: Extraction,
  overrides: DocumentOverrides,
): Partial<NewDocumentRow> {
  const pick = <K extends EditableField>(field: K) =>
    overrides[field] ? overrides[field].value : extraction[field].value;
  return {
    title: pick('title'),
    docType: pick('docType') as DocType | null,
    specialty: pick('specialty') as Specialty | null,
    documentDate: pick('documentDate'),
    institution: pick('institution'),
    doctor: pick('doctor'),
    language: extraction.language.value,
    summary: extraction.summary,
    extraction,
  };
}

/**
 * Runs one document through transcription, extraction and indexing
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
    private readonly users: UsersRepository,
    private readonly indexer: DocumentIndexer,
    private readonly labs: LabsBuilder,
    private readonly insights: InsightsService,
    private readonly queue: DocumentQueue,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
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
      // Last gate before content leaves: consent may have been withdrawn, or
      // the provider changed, while the job waited in the queue.
      const user = await this.users.findById(userId);
      if (!user || !consentAt(user, this.config.LLM_PROVIDER)) {
        throw new PermanentProcessingError('consent_required');
      }
      await this.set(userId, documentId, {
        status: 'processing',
        processingStep: 'transcribing',
        processedPages: 0,
        failureCode: null,
      });
      const pdf = await this.storage.get(document.storageKey);
      const context = { userId, locale: user.locale, document };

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

      // Re-read: the user may have corrected a field while we worked.
      const latest = await this.documents.findById(userId, documentId);
      if (!latest) {
        return; // deleted while processing
      }
      await this.set(userId, documentId, {
        ...columnsFromExtraction(extraction, latest.userOverrides),
        explanation: null, // it was about the previous reading
        processingStep: 'indexing',
      });
      await this.labs.rebuild(userId, documentId);
      // Before "ready", so the page that hears of it finds the insight.
      await this.insights.refreshLabs(userId, documentId);
      await this.index(job);
      await this.set(userId, documentId, {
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

  /**
   * Word search is part of "ready". Vectors are best effort: if the
   * embedding service is down, a separate job adds them later and the
   * document does not have to be transcribed again.
   */
  private async index({ userId, documentId }: ProcessJob): Promise<void> {
    await this.indexer.rebuild({ userId, documentId });
    try {
      await this.indexer.complete({ userId, documentId });
    } catch (error) {
      if (!(error instanceof EmbeddingUnavailableError)) {
        throw error;
      }
      this.logger.warn({ documentId }, 'Embedding postponed');
      await this.queue.enqueueIndex(userId, documentId);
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
