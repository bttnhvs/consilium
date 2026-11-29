import type { Extraction, FailureCode } from '@consilium/shared';
import type { DocumentRow } from '../db/schema';

export interface TranscribedPage {
  pageNo: number;
  text: string;
}

/**
 * A failure that retrying cannot fix (unreadable photo, not a medical
 * document). The document becomes `failed` at once with this code.
 */
export class PermanentProcessingError extends Error {
  constructor(readonly code: FailureCode) {
    super(`Processing failed: ${code}`);
    this.name = 'PermanentProcessingError';
  }
}

/** The AI provider failed or is not configured; worth retrying. */
export class AiUnavailableError extends Error {
  constructor(cause?: unknown) {
    super('AI provider unavailable', { cause });
    this.name = 'AiUnavailableError';
  }
}

export interface StepContext {
  userId: string;
  /** UI language of the user; the summary is written in it. */
  locale: string;
  document: DocumentRow;
}

/** PDF -> text per page. Reports progress after each page. */
export abstract class TranscriptionStep {
  abstract transcribe(
    context: StepContext,
    pdf: Buffer,
    onPage: (done: number) => Promise<void>,
  ): Promise<TranscribedPage[]>;
}

/** Page texts -> validated structured fields. */
export abstract class ExtractionStep {
  abstract extract(
    context: StepContext,
    pages: TranscribedPage[],
  ): Promise<Extraction>;
}
