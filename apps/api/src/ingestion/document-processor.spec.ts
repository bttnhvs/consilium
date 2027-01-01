import {
  AI_CONSENT_VERSION,
  type AiProvider,
  type Extraction,
} from '@consilium/shared';
import type { Clock } from '../common/clock';
import type { AppConfig } from '../config/config.module';
import type { DocumentRow, NewDocumentRow } from '../db/schema';
import type { DocumentEvents } from '../modules/documents/document-events.service';
import type { DocumentPagesRepository } from '../modules/documents/document-pages.repository';
import type { DocumentsRepository } from '../modules/documents/documents.repository';
import type { UsersRepository } from '../modules/auth/users.repository';
import type { StorageProvider } from '../providers/storage/storage.provider';
import type { DocumentQueue } from '../modules/documents/documents.service';
import { EmbeddingUnavailableError } from '../providers/embedding/embedding.types';
import type { InsightsService } from '../modules/insights/insights.service';
import type { LabsBuilder } from '../modules/labs/labs-builder';
import type { DocumentIndexer } from './document-indexer';
import { DocumentProcessor } from './document-processor';
import {
  AiUnavailableError,
  type ExtractionStep,
  PermanentProcessingError,
  type TranscribedPage,
  type TranscriptionStep,
} from './steps';

const USER = 'user-1';
const DOC = 'doc-1';

const extraction: Extraction = {
  docType: { value: 'lab', page: 1, confidence: 'high' },
  title: { value: 'Laboratóriumi lelet', page: 1, confidence: 'high' },
  documentDate: { value: '2026-10-14', page: 1, confidence: 'high' },
  institution: { value: 'Példa Labor Kft.', page: 1, confidence: 'high' },
  doctor: { value: null, page: null, confidence: 'low' },
  specialty: { value: 'laboratory', page: 1, confidence: 'high' },
  language: { value: 'hu', page: null, confidence: 'high' },
  diagnoses: [],
  medications: [],
  labValues: [],
  followUps: [],
  summary: 'Kitalált összefoglaló.',
};

function baseRow(): DocumentRow {
  return {
    id: DOC,
    userId: USER,
    title: null,
    originalName: 'scan.pdf',
    docType: null,
    specialty: null,
    documentDate: null,
    institution: null,
    doctor: null,
    language: null,
    status: 'uploaded',
    processingStep: 'queued',
    processedPages: 0,
    failureCode: null,
    storageKey: 'key',
    mime: 'application/pdf',
    sizeBytes: 10,
    pageCount: 2,
    sha256: 'x',
    summary: null,
    extraction: null,
    userOverrides: {
      doctor: { value: 'Dr. Minta Béla', editedAt: '2026-11-01T00:00:00Z' },
    },
    explanation: null,
    labsVersion: null,
    processedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function setup(
  options: {
    transcribe?: () => Promise<TranscribedPage[]>;
    extract?: () => Promise<Extraction>;
    row?: Partial<DocumentRow>;
    consentFor?: AiProvider;
    embed?: () => Promise<void>;
  } = {},
) {
  let row: DocumentRow | undefined = { ...baseRow(), ...options.row };
  const published: Partial<DocumentRow>[] = [];
  const storedPages: TranscribedPage[][] = [];

  const documents = {
    findById: async (u: string, id: string) =>
      u === USER && id === DOC ? row : undefined,
    update: async (
      _u: string,
      _id: string,
      values: Partial<NewDocumentRow>,
    ) => {
      row = row ? ({ ...row, ...values } as DocumentRow) : undefined;
      return row;
    },
  };
  const pages = {
    replace: async (_u: string, _d: string, p: TranscribedPage[]) => {
      storedPages.push(p);
    },
  };
  const storage = { get: async () => Buffer.from('%PDF') };
  const events = {
    publish: async (_u: string, r: DocumentRow) => {
      published.push({
        status: r.status,
        processingStep: r.processingStep,
        processedPages: r.processedPages,
        failureCode: r.failureCode,
      });
    },
  };
  const transcription = {
    transcribe: async (
      _c: unknown,
      _pdf: Buffer,
      onPage: (n: number) => Promise<void>,
    ) => {
      const result = options.transcribe
        ? await options.transcribe()
        : [
            { pageNo: 1, text: 'page one' },
            { pageNo: 2, text: 'page two' },
          ];
      for (let i = 1; i <= result.length; i++) await onPage(i);
      return result;
    },
  };
  const extractionStep = {
    extract: options.extract ?? (async () => extraction),
  };
  const indexer = {
    rebuild: vi.fn().mockResolvedValue(undefined),
    complete: options.embed ?? (async () => undefined),
  };
  const labs = { rebuild: vi.fn().mockResolvedValue(undefined) };
  const enqueueIndex = vi.fn().mockResolvedValue(undefined);
  const clock = { now: () => new Date('2026-11-29T12:00:00Z') };

  const refreshLabs = vi.fn(async () => undefined);
  const processor = new DocumentProcessor(
    documents as unknown as DocumentsRepository,
    pages as unknown as DocumentPagesRepository,
    storage as unknown as StorageProvider,
    events as unknown as DocumentEvents,
    transcription as unknown as TranscriptionStep,
    extractionStep as unknown as ExtractionStep,
    clock as unknown as Clock,
    {
      findById: async () => ({
        locale: 'hu',
        aiConsentAt: new Date(),
        aiConsentProvider: options.consentFor ?? 'fake',
        aiConsentVersion: AI_CONSENT_VERSION,
      }),
    } as unknown as UsersRepository,
    indexer as unknown as DocumentIndexer,
    labs as unknown as LabsBuilder,
    { refreshLabs } as unknown as InsightsService,
    { enqueueIndex } as unknown as DocumentQueue,
    { LLM_PROVIDER: 'fake' } as AppConfig,
  );
  return {
    processor,
    getRow: () => row,
    published,
    storedPages,
    indexer,
    labs,
    enqueueIndex,
  };
}

const job = { userId: USER, documentId: DOC };

describe('DocumentProcessor', () => {
  it('transcribes, extracts, reports progress and ends ready', async () => {
    const { processor, getRow, published, storedPages, labs } = setup();
    await processor.process(job, { final: false });
    expect(labs.rebuild).toHaveBeenCalledWith(USER, DOC);

    expect(
      published.map((e) => [e.status, e.processingStep, e.processedPages]),
    ).toEqual([
      ['processing', 'transcribing', 0],
      ['processing', 'transcribing', 1],
      ['processing', 'transcribing', 2],
      ['processing', 'extracting', 2],
      ['processing', 'indexing', 2],
      ['ready', null, 2],
    ]);
    expect(storedPages[0]).toHaveLength(2);
    const row = getRow();
    expect(row?.title).toBe('Laboratóriumi lelet');
    expect(row?.docType).toBe('lab');
    expect(row?.documentDate).toBe('2026-10-14');
    expect(row?.extraction).toEqual(extraction);
  });

  it('sends nothing when consent was given for another provider', async () => {
    const transcribe = vi.fn();
    const { processor, getRow } = setup({ transcribe, consentFor: 'gemini' });
    await processor.process(job, { final: false });
    expect(transcribe).not.toHaveBeenCalled();
    expect(getRow()).toMatchObject({
      status: 'failed',
      failureCode: 'consent_required',
    });
  });

  it('never touches the user corrections', async () => {
    const { processor, getRow } = setup();
    await processor.process(job, { final: false });
    expect(getRow()?.userOverrides.doctor?.value).toBe('Dr. Minta Béla');
    // The filterable column carries the corrected value, not the extracted one.
    expect(getRow()?.doctor).toBe('Dr. Minta Béla');
    expect(getRow()?.extraction?.doctor.value).toBeNull();
  });

  it('fails at once on a permanent error, without retrying', async () => {
    const { processor, getRow } = setup({
      transcribe: async () => {
        throw new PermanentProcessingError('unreadable');
      },
    });
    await expect(
      processor.process(job, { final: false }),
    ).resolves.toBeUndefined();
    expect(getRow()?.status).toBe('failed');
    expect(getRow()?.failureCode).toBe('unreadable');
  });

  it('rethrows a transient error so the queue retries', async () => {
    const { processor, getRow } = setup({
      extract: async () => {
        throw new AiUnavailableError();
      },
    });
    await expect(
      processor.process(job, { final: false }),
    ).rejects.toBeInstanceOf(AiUnavailableError);
    expect(getRow()?.status).toBe('processing');
    expect(getRow()?.processingStep).toBe('queued');
  });

  it('gives up on the last attempt with a readable reason', async () => {
    const { processor, getRow } = setup({
      extract: async () => {
        throw new AiUnavailableError();
      },
    });
    await processor.process(job, { final: true });
    expect(getRow()?.status).toBe('failed');
    expect(getRow()?.failureCode).toBe('ai_unavailable');
  });

  it('is ready without vectors when embedding is down, and queues them', async () => {
    const { processor, getRow, indexer, enqueueIndex } = setup({
      embed: async () => {
        throw new EmbeddingUnavailableError('api 429');
      },
    });
    await processor.process(job, { final: false });
    expect(indexer.rebuild).toHaveBeenCalledTimes(1);
    expect(getRow()?.status).toBe('ready');
    expect(enqueueIndex).toHaveBeenCalledWith(USER, DOC);
  });

  it('skips a ready document unless reprocessing', async () => {
    const { processor, published } = setup({ row: { status: 'ready' } });
    await processor.process(job, { final: false });
    expect(published).toHaveLength(0);

    await processor.process({ ...job, reprocess: true }, { final: false });
    expect(published.at(-1)?.status).toBe('ready');
  });

  it('does nothing for a document deleted while queued', async () => {
    const { processor, published } = setup();
    await processor.process({ ...job, documentId: 'gone' }, { final: false });
    expect(published).toHaveLength(0);
  });
});
