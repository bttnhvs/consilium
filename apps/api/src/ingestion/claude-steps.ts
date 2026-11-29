import { PDFDocument } from '@cantoo/pdf-lib';
import { Injectable } from '@nestjs/common';
import type { Extraction } from '@consilium/shared';
import {
  LlmRefusalError,
  LlmService,
  LlmUnavailableError,
} from '../providers/llm/llm.service';
import {
  EXTRACT_SYSTEM,
  extractionOutputSchema,
  SUMMARY_LANGUAGE,
} from './prompts/extract.prompt';
import {
  TRANSCRIBE_SYSTEM,
  transcriptionOutputSchema,
} from './prompts/transcribe.prompt';
import {
  AiUnavailableError,
  ExtractionStep,
  PermanentProcessingError,
  type StepContext,
  type TranscribedPage,
  TranscriptionStep,
} from './steps';

/** Pages transcribed in parallel per document. */
const PAGE_CONCURRENCY = 3;

/** Maps model-layer errors to processing outcomes. */
function asProcessingError(error: unknown): Error {
  if (error instanceof LlmRefusalError) {
    return new PermanentProcessingError('unsupported_content');
  }
  if (error instanceof LlmUnavailableError) {
    return new AiUnavailableError(error);
  }
  return error instanceof Error ? error : new Error('Unknown error');
}

/** One single-page PDF per page, so each call sees exactly one page. */
export async function splitPdf(pdf: Buffer): Promise<Buffer[]> {
  const source = await PDFDocument.load(pdf);
  const pages: Buffer[] = [];
  for (let i = 0; i < source.getPageCount(); i++) {
    const single = await PDFDocument.create();
    const [page] = await single.copyPages(source, [i]);
    if (page) single.addPage(page);
    pages.push(Buffer.from(await single.save()));
  }
  return pages;
}

/** Runs tasks with a concurrency limit, keeping result order. */
async function mapLimited<T, R>(
  items: T[],
  limit: number,
  task: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await task(items[index] as T, index);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

@Injectable()
export class ClaudeTranscription extends TranscriptionStep {
  constructor(private readonly llm: LlmService) {
    super();
  }

  async transcribe(
    context: StepContext,
    pdf: Buffer,
    onPage: (done: number) => Promise<void>,
  ): Promise<TranscribedPage[]> {
    const pages = await splitPdf(pdf);
    let done = 0;
    try {
      const results = await mapLimited(
        pages,
        PAGE_CONCURRENCY,
        async (page, index) => {
          const result = await this.llm.structured({
            userId: context.userId,
            documentId: context.document.id,
            agentId: 'ingestion.transcribe',
            tier: 'standard',
            effort: 'low',
            system: TRANSCRIBE_SYSTEM,
            schema: transcriptionOutputSchema,
            content: [
              {
                type: 'document',
                source: {
                  type: 'base64',
                  media_type: 'application/pdf',
                  data: page.toString('base64'),
                },
              },
              { type: 'text', text: 'Transcribe this page.' },
            ],
          });
          done += 1;
          await onPage(done);
          return {
            pageNo: index + 1,
            text: result.legibility === 'unreadable' ? '' : result.markdown,
          };
        },
      );
      if (results.every((page) => page.text.trim() === '')) {
        throw new PermanentProcessingError('unreadable');
      }
      return results;
    } catch (error) {
      throw asProcessingError(error);
    }
  }
}

/** Keeps page references inside the document; anything else becomes null. */
export function sanitizePages(
  extraction: Extraction,
  pageCount: number,
): Extraction {
  const fix = (page: number | null) =>
    page !== null && page >= 1 && page <= pageCount ? page : null;
  const fixList = <T extends { page: number | null }>(items: T[]) =>
    items.map((item) => ({ ...item, page: fix(item.page) }));
  const located = <T extends { page: number | null }>(field: T) => ({
    ...field,
    page: fix(field.page),
  });
  return {
    ...extraction,
    docType: located(extraction.docType),
    title: located(extraction.title),
    documentDate: located(extraction.documentDate),
    institution: located(extraction.institution),
    doctor: located(extraction.doctor),
    specialty: located(extraction.specialty),
    language: located(extraction.language),
    diagnoses: fixList(extraction.diagnoses),
    medications: fixList(extraction.medications),
    labValues: fixList(extraction.labValues),
    followUps: fixList(extraction.followUps),
  };
}

/** Page texts in tags, so the model can cite pages and tell data from rules. */
export function pagesAsDocument(pages: TranscribedPage[]): string {
  return pages
    .map((page) => `<page number="${page.pageNo}">\n${page.text}\n</page>`)
    .join('\n');
}

@Injectable()
export class ClaudeExtraction extends ExtractionStep {
  constructor(private readonly llm: LlmService) {
    super();
  }

  async extract(
    context: StepContext,
    pages: TranscribedPage[],
  ): Promise<Extraction> {
    const language = SUMMARY_LANGUAGE[context.locale] ?? 'Hungarian';
    try {
      const result = await this.llm.structured({
        userId: context.userId,
        documentId: context.document.id,
        agentId: 'ingestion.extract',
        tier: 'standard',
        effort: 'medium',
        system: EXTRACT_SYSTEM,
        schema: extractionOutputSchema,
        content: [
          {
            type: 'text',
            text: `<document>\n${pagesAsDocument(pages)}\n</document>\n\nSummary language: ${language}.`,
          },
        ],
      });
      if (!result.isMedicalDocument) {
        throw new PermanentProcessingError('unsupported_content');
      }
      return sanitizePages(result.extraction, pages.length);
    } catch (error) {
      throw asProcessingError(error);
    }
  }
}
