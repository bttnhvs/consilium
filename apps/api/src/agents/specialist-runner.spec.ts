import type {
  AnswerStep,
  LabPointDto,
  MeasurementKind,
  ReadingDto,
} from '@consilium/shared';
import type { Clock } from '../common/clock';
import type { AppConfig } from '../config/config.module';
import type { DocumentRow } from '../db/schema';
import type { DocumentPagesRepository } from '../modules/documents/document-pages.repository';
import type { DocumentsRepository } from '../modules/documents/documents.repository';
import type { LabsService } from '../modules/labs/labs.service';
import type { MeasurementsService } from '../modules/measurements/measurements.service';
import { summarize } from '../modules/measurements/summary';
import type { PhotosRepository } from '../modules/photos/photos.repository';
import type { ProfileService } from '../modules/profile/profile.service';
import type { RehabService } from '../modules/rehab/rehab.service';
import type { SearchService } from '../modules/search/search.service';
import type { SymptomsRepository } from '../modules/symptoms/symptoms.repository';
import type { AgentRunsRepository } from '../providers/llm/agent-runs.repository';
import { FakeProvider } from '../providers/llm/fake.provider';
import { LlmService } from '../providers/llm/llm.service';
import { CaseFiles } from './case-file';
import { ConsultPipeline, type ProgressEvent } from './consult-pipeline';
import {
  ReviewUnavailableError,
  SafetyReviewer,
} from './review/safety-reviewer';
import { Router } from './router/router';
import { SpecialistRunner } from './specialist-runner';
import { cardiologist } from './specialists/cardiologist';
import { gp } from './specialists/gp';
import { Synthesizer } from './synthesis/synthesizer';
import { AgentTools, lineOf } from './tools/agent-tools';

const LINE = '| Ferritin | 11 L | µg/l | 15–150 |';
const row = { id: 'doc-1', title: 'Labor', status: 'ready' } as DocumentRow;

const reading = (measuredAt: string, sys: number, dia: number): ReadingDto => ({
  id: measuredAt,
  measuredAt,
  source: 'manual',
  device: null,
  values: { bp_systolic: sys, bp_diastolic: dia },
});

function setup(rows: DocumentRow[] = [row]) {
  const passages = vi
    .fn()
    .mockResolvedValue(
      rows.map(({ id }) => ({ documentId: id, page: 1, text: LINE })),
    );
  const pages = {
    list: vi.fn().mockResolvedValue([{ pageNo: 1, text: LINE }]),
  } as unknown as DocumentPagesRepository;
  const labs = {
    analytes: async () => ({ items: [] }),
  } as unknown as LabsService;
  const clock = { now: () => new Date('2026-12-28T10:00:00Z') } as Clock;
  const measurements = {
    newest: async () => [],
    series: async (_: string, { kind }: { kind: MeasurementKind }) => {
      const readings = [
        reading('2026-12-27T07:00:00.000Z', 124, 80),
        reading('2026-12-20T07:00:00.000Z', 130, 86),
      ];
      return { readings, stats: summarize(kind, readings) };
    },
  } as unknown as MeasurementsService;
  const tools = new AgentTools(
    { passages } as unknown as SearchService,
    labs,
    pages,
    measurements,
    {} as SymptomsRepository,
    {} as PhotosRepository,
    {} as RehabService,
  );
  const runner = new SpecialistRunner(
    new LlmService(
      { LLM_PROVIDER: 'fake' } as AppConfig,
      new FakeProvider(),
      { insert: async () => undefined } as unknown as AgentRunsRepository,
      clock,
    ),
    tools,
    pages,
    clock,
  );
  const caseFiles = new CaseFiles(
    { list: async () => rows } as unknown as DocumentsRepository,
    labs,
    {
      get: async () => ({
        birthDate: null,
        conditions: [],
        allergies: [],
        medications: [],
      }),
    } as unknown as ProfileService,
    measurements,
    clock,
  );
  const llm = runner['llm'];
  const pipeline = new ConsultPipeline(
    caseFiles,
    new Router(llm, clock),
    runner,
    new Synthesizer(llm),
    new SafetyReviewer(llm),
  );
  return { caseFiles, pipeline, runner, tools, passages, pages };
}

const run = {
  userId: 'user-1',
  locale: 'hu' as const,
  conversationId: 'c',
  messageId: 'm',
  question: 'Milyen a ferritinem?',
  history: [],
};

describe('SpecialistRunner', () => {
  it('answers from a tool result with a checked source', async () => {
    const { runner, passages, caseFiles } = setup();
    const seen: AnswerStep[] = [];
    const result = await runner.run(gp, {
      ...run,
      caseFile: await caseFiles.load(run.userId),
      onStep: (s) => seen.push(s),
    });
    expect(result.citations).toEqual([
      {
        ref: 1,
        documentId: 'doc-1',
        pageNo: 1,
        quote: 'Ferritin · 11 L · µg/l · 15–150',
      },
    ]);
    expect(result.body.findings[0]?.refs).toEqual([1]);
    expect(result.steps).toEqual([
      { tool: 'context', detail: null },
      { tool: 'search_documents', detail: 'ferritin' },
    ]);
    expect(seen).toEqual(result.steps);
    // The user id comes from the server, never from the model.
    expect(passages.mock.calls[0]?.[0]).toBe('user-1');
  });

  it('answers from home measurements and cites the period, not a copy', async () => {
    const { runner, caseFiles } = setup([]);
    const { body, citations, steps } = await runner.run(cardiologist, {
      ...run,
      question: 'Hogyan alakult a vérnyomásom?',
      caseFile: await caseFiles.load(run.userId),
      onStep: () => undefined,
    });
    expect(body.findings[0]).toMatchObject({ refs: [1] });
    expect(body.findings[0]?.text).toContain('127/83');
    expect(citations[0]?.series).toEqual({
      kind: 'blood_pressure',
      from: new Date('2026-11-28T10:00:00Z'),
      to: new Date('2026-12-28T10:00:00Z'),
    });
    expect(steps.at(-1)).toEqual({
      tool: 'get_measurements',
      detail: 'blood_pressure',
    });
  });

  it('says what is missing when there is no document', async () => {
    const { runner, caseFiles } = setup([]);
    const caseFile = await caseFiles.load(run.userId);
    const result = await runner.run(gp, {
      ...run,
      caseFile,
      onStep: () => undefined,
    });
    expect(result.citations).toEqual([]);
    expect(result.body.missing).toHaveLength(1);
  });
});

describe('ConsultPipeline', () => {
  async function ask(question: string, mode: 'consilium' | 'single') {
    const events: ProgressEvent[] = [];
    const answer = setup().pipeline.answer({
      ...run,
      question,
      mode,
      specialistId: mode === 'single' ? 'lab_analyst' : null,
      emit: (event) => events.push(event),
    });
    await answer.catch(() => undefined);
    return { events, answer };
  }

  it('asks two specialists, names them and joins their sources', async () => {
    const { answer, events } = await ask('Miért vagyok fáradt?', 'consilium');
    const { agentId, body, citations, parts, review } = await answer;
    expect(agentId).toBe('gp');
    expect(body.lead).toContain('szakértők szerint');
    expect(body.findings[0]).toMatchObject({
      said: ['lab_analyst', 'dietitian'],
      basis: 'documents',
      refs: [1],
    });
    // Both quoted the same line: one source, not two.
    expect(citations).toHaveLength(1);
    expect(parts.map((part) => part.agentId)).toEqual([
      'lab_analyst',
      'dietitian',
    ]);
    expect(review).toEqual([]);
    expect(
      events.flatMap((e) => (e.type === 'agent_started' ? [e.agentId] : [])),
    ).toEqual(['router', 'lab_analyst', 'dietitian', 'synthesis', 'review']);
  });

  it('answers without a specialist that failed, and says so', async () => {
    const { answer, events } = await ask('szimulált kiesés', 'consilium');
    const { agentId, parts } = await answer;
    expect(agentId).toBe('lab_analyst');
    expect(parts[1]).toMatchObject({ agentId: 'dietitian', body: null });
    expect(events).toContainEqual({
      type: 'agent_finished',
      agentId: 'dietitian',
      data: { ok: false },
    });
  });

  it('takes out advice the reviewer objects to, in single mode too', async () => {
    const { answer } = await ask('tiltott tanács', 'single');
    const { body, review } = await answer;
    expect(JSON.stringify(body)).not.toContain('vastablett');
    expect(body.findings).toHaveLength(2);
    expect(review).toEqual([{ rule: 'medication', action: 'removed' }]);
  });

  it('gives no answer when the reviewer cannot run', async () => {
    const { answer } = await ask('szimulált ellenőrzési hiba', 'single');
    await expect(answer).rejects.toBeInstanceOf(ReviewUnavailableError);
  });
});

describe('AgentTools', () => {
  const context = {
    userId: 'user-1',
    locale: 'hu' as const,
    documents: new Map([['D1', row]]),
    medications: [],
    now: new Date('2026-12-28T10:00:00Z'),
    series: new Map(),
    entered: [],
    onStep: () => undefined,
  };

  it('refuses unknown tools, bad arguments and unlisted documents', async () => {
    const { tools, pages } = setup();
    const call = (name: string, args: unknown) =>
      tools.run(gp.tools, context, name, args);
    await expect(call('delete_document', {})).resolves.toHaveProperty('error');
    await expect(call('get_document', { doc: 5 })).resolves.toEqual({
      error: 'invalid arguments',
    });
    await expect(
      call('get_document_pages', { doc: 'doc-2', pages: [1] }),
    ).resolves.toEqual({ error: 'not found' });
    expect(pages.list).not.toHaveBeenCalled();
  });

  it('quotes the line a lab value was read from', () => {
    const point = {
      printed: { name: 'Ferritin', value: 3.6, unit: null },
    } as LabPointDto;
    const lines = ['Ferritin · 13,6', 'Ferritin · 3,6 · µg/l', 'CRP · 3,6'];
    expect(lineOf(lines, point)).toBe('Ferritin · 3,6 · µg/l');
    expect(lineOf(['CRP · 3,6'], point)).toBeNull();
  });
});
