import { PDFDocument } from '@cantoo/pdf-lib';
import { type Extraction, extractionSchema } from '@consilium/shared';
import type { DocumentRow } from '../db/schema';
import type { LlmService, StructuredCall } from '../providers/llm/llm.service';
import {
  LlmRefusalError,
  LlmUnavailableError,
} from '../providers/llm/llm.types';
import { structuredOutput } from '../providers/llm/output-format';
import {
  ModelExtraction,
  ModelTranscription,
  sanitizePages,
  splitPdf,
} from './model-steps';
import { pagesAsDocument } from './prompts/document-text';
import { extractionOutputSchema } from './prompts/extract.prompt';
import { AiUnavailableError, PermanentProcessingError } from './steps';

/** Recorded-fixture style fake: returns queued responses, records calls. */
class FakeLlm {
  calls: StructuredCall<never>[] = [];
  constructor(
    private readonly respond: (call: StructuredCall<never>) => unknown,
  ) {}
  async structured(call: StructuredCall<never>) {
    this.calls.push(call);
    return this.respond(call);
  }
}

const fixtureExtraction: Extraction = {
  docType: { value: 'lab', page: 1, confidence: 'high' },
  title: { value: 'Laborlelet – vérkép', page: 1, confidence: 'high' },
  documentDate: { value: '2026-10-14', page: 1, confidence: 'high' },
  institution: { value: 'Példa Labor Kft.', page: 1, confidence: 'high' },
  doctor: { value: 'Dr. Minta Béla', page: 9, confidence: 'medium' },
  specialty: { value: 'laboratory', page: 1, confidence: 'high' },
  language: { value: 'hu', page: null, confidence: 'high' },
  diagnoses: [],
  medications: [],
  labValues: [
    {
      name: 'Ferritin',
      valueNum: 15,
      valueText: null,
      unit: 'µg/l',
      refLow: 15,
      refHigh: 150,
      flag: 'normal',
      page: 2,
      confidence: 'high',
    },
  ],
  followUps: [],
  summary: 'Kitalált összefoglaló.',
};

async function pdfWithPages(count: number): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < count; i++) pdf.addPage([595, 842]);
  return Buffer.from(await pdf.save());
}

const context = {
  userId: 'user-1',
  locale: 'hu',
  document: { id: 'doc-1' } as DocumentRow,
};

describe('splitPdf', () => {
  it('produces one single-page PDF per page', async () => {
    const pages = await splitPdf(await pdfWithPages(3));
    expect(pages).toHaveLength(3);
    for (const page of pages) {
      expect((await PDFDocument.load(page)).getPageCount()).toBe(1);
    }
  });
});

describe('ModelTranscription', () => {
  it('transcribes every page in order and reports progress', async () => {
    const llm = new FakeLlm(() => ({
      legibility: 'readable',
      markdown: 'szöveg',
    }));
    const step = new ModelTranscription(llm as unknown as LlmService);
    const progress: number[] = [];

    const pages = await step.transcribe(
      context,
      await pdfWithPages(4),
      async (n) => {
        progress.push(n);
      },
    );

    expect(pages.map((p) => p.pageNo)).toEqual([1, 2, 3, 4]);
    expect(progress).toEqual([1, 2, 3, 4]);
    expect(llm.calls).toHaveLength(4);
    const first = llm.calls[0];
    expect(first?.agentId).toBe('ingestion.transcribe');
    expect(first?.content[0]).toMatchObject({
      kind: 'pdf',
    });
  });

  it('keeps unreadable pages empty and fails when nothing is readable', async () => {
    const llm = new FakeLlm(() => ({
      legibility: 'unreadable',
      markdown: 'x',
    }));
    const step = new ModelTranscription(llm as unknown as LlmService);
    await expect(
      step.transcribe(context, await pdfWithPages(2), async () => undefined),
    ).rejects.toMatchObject({ code: 'unreadable' });
  });

  it('turns a refusal into unsupported content and an outage into a retry', async () => {
    const pdf = await pdfWithPages(1);
    const refused = new ModelTranscription(
      new FakeLlm(() => {
        throw new LlmRefusalError('cyber');
      }) as unknown as LlmService,
    );
    await expect(
      refused.transcribe(context, pdf, async () => undefined),
    ).rejects.toEqual(new PermanentProcessingError('unsupported_content'));

    const down = new ModelTranscription(
      new FakeLlm(() => {
        throw new LlmUnavailableError('api 529');
      }) as unknown as LlmService,
    );
    await expect(
      down.transcribe(context, pdf, async () => undefined),
    ).rejects.toBeInstanceOf(AiUnavailableError);
  });
});

describe('ModelExtraction', () => {
  const pages = [
    { pageNo: 1, text: 'LABORATÓRIUMI LELET' },
    { pageNo: 2, text: '| Ferritin | 15 | µg/l |' },
  ];

  it('sends tagged pages and the summary language, returns sanitised data', async () => {
    const llm = new FakeLlm(() => ({
      isMedicalDocument: true,
      extraction: fixtureExtraction,
    }));
    const step = new ModelExtraction(llm as unknown as LlmService);

    const result = await step.extract({ ...context, locale: 'en' }, pages);

    const text = (llm.calls[0]?.content[0] as { text: string }).text;
    expect(text).toContain('<page number="2">');
    expect(text).toContain('Summary language: English.');
    // page 9 does not exist in a 2-page document
    expect(result.doctor.page).toBeNull();
    expect(result.labValues[0]?.page).toBe(2);
  });

  it('rejects documents that are not medical', async () => {
    const llm = new FakeLlm(() => ({
      isMedicalDocument: false,
      extraction: fixtureExtraction,
    }));
    const step = new ModelExtraction(llm as unknown as LlmService);
    await expect(step.extract(context, pages)).rejects.toMatchObject({
      code: 'unsupported_content',
    });
  });
});

describe('helpers', () => {
  it('wraps pages in numbered tags', () => {
    expect(pagesAsDocument([{ pageNo: 1, text: 'a' }])).toBe(
      '<page number="1">\na\n</page>',
    );
  });

  it('nulls page references outside the document', () => {
    const fixed = sanitizePages(fixtureExtraction, 1);
    expect(fixed.labValues[0]?.page).toBeNull();
    expect(fixed.title.page).toBe(1);
  });
});

describe('structured output format', () => {
  const format = structuredOutput(extractionOutputSchema);

  it('produces a JSON schema the API accepts', () => {
    const json = JSON.stringify(format.schema);
    expect(format.type).toBe('json_schema');
    // Unsupported constraints are stripped by the SDK and checked locally.
    expect(json).not.toMatch(/"minLength"|"maxLength"|"minimum"|"maximum"/);
    expect(json).toContain('"additionalProperties":false');
  });

  it('parses and validates output with the shared zod/mini schema', () => {
    const valid = JSON.stringify({
      isMedicalDocument: true,
      extraction: fixtureExtraction,
    });
    expect(format.parse(valid)).toEqual({
      isMedicalDocument: true,
      extraction: fixtureExtraction,
    });
    expect(extractionSchema.safeParse(fixtureExtraction).success).toBe(true);

    const invalid = JSON.stringify({ isMedicalDocument: true, extraction: {} });
    expect(() => format.parse(invalid)).toThrow();
  });
});
