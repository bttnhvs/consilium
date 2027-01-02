import { HttpException, Injectable } from '@nestjs/common';
import {
  type AnswerStep,
  type ConsultTool,
  isoDateSchema,
  isVeryHighPressure,
  type LabPointDto,
  type Locale,
  measurementKinds,
  type MedicationDto,
  SEARCH_QUERY_MAX_LENGTH,
} from '@consilium/shared';
import * as z from 'zod/mini';
import type { DocumentRow } from '../../db/schema';
import { DocumentPagesRepository } from '../../modules/documents/document-pages.repository';
import { effectiveField } from '../../modules/documents/documents.mapper';
import { LabsService } from '../../modules/labs/labs.service';
import { MeasurementsService } from '../../modules/measurements/measurements.service';
import { DAY_MS } from '../../modules/measurements/summary';
import { PhotosRepository } from '../../modules/photos/photos.repository';
import { RehabService } from '../../modules/rehab/rehab.service';
import { fold } from '../../modules/search/query-words';
import { SearchService } from '../../modules/search/search.service';
import { plainText } from '../../modules/search/snippet';
import { SymptomsRepository } from '../../modules/symptoms/symptoms.repository';
import { dayOf } from '../../modules/conversations/day';
import { addDays } from '../../common/dates';
import type { LlmTool } from '../../providers/llm/llm.types';
import type { Citable } from '../answer/check-answer';
import { measurementLines } from './measurement-lines';

export type AgentToolName = Exclude<ConsultTool, 'context'>;

/** Who is asking. The server fills this in; the model never sees the ids. */
export interface ToolContext {
  userId: string;
  locale: Locale;
  /** Documents the model may read, by the short id it knows them by. */
  documents: ReadonlyMap<string, DocumentRow>;
  medications: readonly MedicationDto[];
  /** Measurement periods end here, the same for every specialist. */
  now: Date;
  /** Measurement series the model has seen in this run and may cite. */
  series: Map<string, Citable>;
  /** Values the user entered: an answer may repeat them without a document. */
  entered: string[];
  onStep(step: AnswerStep): void;
}

type ToolResult = Record<string, unknown>;

interface AgentTool<T extends z.ZodMiniType = z.ZodMiniType> {
  description: string;
  parameters: T;
  run(context: ToolContext, args: z.infer<T>): Promise<ToolResult>;
}

const MAX_PASSAGES = 8;
const MAX_PAGES = 4;
const MAX_PAGE_CHARS = 8_000;
const MAX_POINTS = 24;
const MAX_ENTRIES = 60;

/** Or the newest day is taken for today. */
const TODAY_OPEN_NOTE =
  'The steps of today are not here, because the day is not over. If the question is about today, say exactly that in "missing"; never give the number of another day for it.';

/** The same advice the app shows by itself after such a reading. */
const VERY_HIGH_NOTE =
  'The newest reading is very high (180/110 or above). Set attention for it. Say that it is worth resting for five minutes and measuring again, talking to a doctor today if it stays that high, and calling 112 with chest pain, shortness of breath, back pain, numbness, weakness, or trouble with speech or sight.';

const NOTHING_ENTERED =
  'The user has entered nothing here. Say so in "missing" if the answer would need it; make no finding of it.';

const doc = z.string().check(z.describe('Document id, e.g. "D1"'));
const day = z.optional(isoDateSchema.check(z.describe('YYYY-MM-DD')));

/** Ties the argument type of `run` to the schema. */
const tool = <T extends z.ZodMiniType>(definition: AgentTool<T>) =>
  definition as unknown as AgentTool;

/**
 * The read-only tools of the agents. Every query gets the user id from the
 * server; the model names documents by short ids that exist only within the
 * run, so it cannot reach anything else.
 */
@Injectable()
export class AgentTools {
  constructor(
    private readonly search: SearchService,
    private readonly labs: LabsService,
    private readonly pages: DocumentPagesRepository,
    private readonly measurements: MeasurementsService,
    private readonly symptoms: SymptomsRepository,
    private readonly photos: PhotosRepository,
    private readonly rehab: RehabService,
  ) {}

  private readonly tools: Record<AgentToolName, AgentTool> = {
    search_documents: tool({
      description:
        'Searches the text of the user\'s documents by words and by meaning. Returns the best passage of each matching document with its document id and page. Use short queries in the language of the documents, e.g. "vérkép eredmény".',
      parameters: z.object({
        query: z
          .string()
          .check(z.minLength(1), z.maxLength(SEARCH_QUERY_MAX_LENGTH)),
        from: day,
        to: day,
      }),
      run: async (context, { query, from, to }) => {
        context.onStep({ tool: 'search_documents', detail: query });
        const ids = new Map(
          [...context.documents].map(([alias, row]) => [row.id, alias]),
        );
        const hits = await this.search.passages(
          context.userId,
          { q: query, from, to },
          MAX_PASSAGES,
        );
        return {
          passages: hits.flatMap(({ documentId, page, text }) => {
            const alias = ids.get(documentId);
            return alias ? [{ doc: alias, page, text: plainText(text) }] : [];
          }),
        };
      },
    }),
    get_document: tool({
      description:
        'What is known about one document: type, date, institution, doctor, summary, diagnoses, medications, lab values, recommended follow-ups. This is a digest: take quotes from get_document_pages, search_documents or get_lab_trend.',
      parameters: z.object({ doc }),
      run: async (context, args) => {
        const row = this.document(context, args.doc);
        context.onStep({ tool: 'get_document', detail: titleOf(row) });
        const value = (field: Parameters<typeof effectiveField>[1]) =>
          effectiveField(row, field).value;
        return {
          title: titleOf(row),
          type: row.docType,
          date: row.documentDate,
          institution: value('institution'),
          doctor: value('doctor'),
          pages: row.pageCount,
          summary: row.summary,
          diagnoses: row.extraction?.diagnoses ?? [],
          medications: row.extraction?.medications ?? [],
          labValues: row.extraction?.labValues ?? [],
          followUps: row.extraction?.followUps ?? [],
        };
      },
    }),
    get_document_pages: tool({
      description: `The full text of pages of one document, at most ${MAX_PAGES} pages per call.`,
      parameters: z.object({
        doc,
        pages: z.array(z.int()).check(z.minLength(1)),
      }),
      run: async (context, args) => {
        const row = this.document(context, args.doc);
        context.onStep({ tool: 'get_document_pages', detail: titleOf(row) });
        const wanted = new Set(args.pages.slice(0, MAX_PAGES));
        const pages = await this.pages.list(context.userId, row.id);
        return {
          pageCount: row.pageCount,
          pages: pages
            .filter((page) => wanted.has(page.pageNo))
            .map((page) => ({
              page: page.pageNo,
              text: plainText(page.text).slice(0, MAX_PAGE_CHARS),
            })),
        };
      },
    }),
    get_medications: tool({
      description:
        'The list of medicines and supplements the user keeps (dose and schedule in their own words, "until" means no longer taken), and the ones their documents mention with document id and page. The list is "profile" data. To cite a document, take the quote from get_document_pages or search_documents.',
      parameters: z.object({}),
      run: async (context) => {
        context.onStep({ tool: 'get_medications', detail: null });
        return {
          list: context.medications.map((medication) => ({
            name: medication.name,
            kind: medication.kind,
            activeIngredient: medication.activeIngredient,
            dose: medication.dose,
            schedule: medication.schedule,
            since: medication.startDate,
            until: medication.endDate,
          })),
          inDocuments: [...context.documents].flatMap(([alias, row]) =>
            (row.extraction?.medications ?? []).map(
              ({ name, dose, schedule, page }) => ({
                name,
                dose,
                schedule,
                doc: alias,
                page,
                date: row.documentDate,
              }),
            ),
          ),
        };
      },
    }),
    get_measurements: tool({
      description:
        'Readings the user took at home: weight, body fat, blood pressure (with pulse), pulse, sleep or steps. Sleep and steps are totals of whole days: sleep belongs to the day of waking, and the steps of today are left out because the day is not over. Never call an amount of sleep or steps good or bad. Returns lines with the average, the extremes, the change, weekly averages and the newest readings, all calculated by a program, and the id of the series. Cite it with that id as the document, page 1, and one of the lines as the quote.',
      parameters: z.object({
        kind: z.enum(measurementKinds),
        days: z
          .int()
          .check(
            z.minimum(1),
            z.maximum(365),
            z.describe('How many days back; 30 unless the question says else'),
          ),
      }),
      run: async (context, { kind, days }) => {
        context.onStep({ tool: 'get_measurements', detail: kind });
        const to = context.now;
        const period = {
          kind,
          from: new Date(to.getTime() - days * DAY_MS),
          to,
        };
        const { readings, stats } = await this.measurements.series(
          context.userId,
          period,
        );
        if (!stats) {
          return {
            readings: 0,
            note: `No readings in this period${kind === 'steps' ? ' (today is not over, so it is left out)' : ''}. Say so in the lead and in "missing"; make no finding of it.`,
          };
        }
        const lines = measurementLines(
          kind,
          readings,
          stats,
          to,
          context.locale,
        );
        const id = `M${context.series.size + 1}`;
        context.series.set(id, {
          series: period,
          pages: [{ pageNo: 1, text: lines.join('\n') }],
        });
        const [newest] = readings;
        return {
          series: id,
          readings: stats.count,
          lines,
          ...(newest && isVeryHighPressure(newest.values)
            ? { note: VERY_HIGH_NOTE }
            : kind === 'steps'
              ? { note: TODAY_OPEN_NOTE }
              : {}),
        };
      },
    }),
    get_symptoms: tool({
      description:
        'The symptom diary the user keeps: day, their own words, severity as they felt it, tags. Newest first. This is "profile" data: the user wrote it, no doctor did.',
      parameters: z.object({
        days: z
          .int()
          .check(
            z.minimum(1),
            z.maximum(365),
            z.describe('How many days back; 30 unless the question says else'),
          ),
      }),
      run: async (context, { days }) => {
        context.onStep({ tool: 'get_symptoms', detail: null });
        const entries = await this.symptoms.list(
          context.userId,
          addDays(dayOf(context.now), -days),
        );
        const shown = entries.slice(0, MAX_ENTRIES);
        context.entered.push(...shown.map(({ text }) => text));
        return {
          count: entries.length,
          entries: shown.map(({ date, text, severity, tags }) => ({
            date,
            text,
            severity,
            tags,
          })),
          ...(entries.length === 0 ? { note: NOTHING_ENTERED } : {}),
        };
      },
    }),
    get_photos: tool({
      description:
        'The photo diary without the pictures: for each series its name, the body area, and the date and note of every photo. This is "profile" data. You never see a picture, so never say how the skin looks or whether it changed beyond the words of the notes.',
      parameters: z.object({}),
      run: async (context) => {
        context.onStep({ tool: 'get_photos', detail: null });
        const [series, photos] = await Promise.all([
          this.photos.series(context.userId),
          this.photos.photos(context.userId),
        ]);
        context.entered.push(...photos.map(({ note }) => note ?? ''));
        return {
          series: series.map(({ id, title, bodyArea }) => ({
            title,
            bodyArea,
            photos: photos
              .filter(({ seriesId }) => seriesId === id)
              .slice(-MAX_ENTRIES)
              .map(({ takenOn, note }) => ({ date: takenOn, note })),
          })),
          ...(series.length === 0 ? { note: NOTHING_ENTERED } : {}),
        };
      },
    }),
    get_rehab_plan: tool({
      description:
        'The running rehabilitation plan as the user typed it in from their doctor or physiotherapist: exercises, how much, how many times a day, how many were done today, and the total done on each of the last seven days. This is "profile" data. Repeat it as it is; never add, drop or change an exercise.',
      parameters: z.object({}),
      run: async (context) => {
        context.onStep({ tool: 'get_rehab_plan', detail: null });
        const { current } = await this.rehab.get(context.userId);
        if (!current) return { note: NOTHING_ENTERED };
        const { title, startedOn, note, sourceTitle, exercises, week } =
          current;
        context.entered.push(
          note ?? '',
          ...exercises.flatMap(({ amount, instructions }) => [
            amount,
            instructions ?? '',
          ]),
        );
        return {
          title,
          startedOn,
          note,
          fromDocument: sourceTitle,
          exercises: exercises.map(
            ({ name, amount, timesPerDay, instructions, doneToday }) => ({
              name,
              amount,
              timesPerDay,
              instructions,
              doneToday,
            }),
          ),
          doneByDay: week,
        };
      },
    }),
    get_lab_trend: tool({
      description:
        'All stored values of one lab analyte, oldest first, as printed on the documents, with the reference range printed next to each and a ready quote.',
      parameters: z.object({
        analyte: z
          .string()
          .check(z.describe('Key from the list of analytes'), z.minLength(1)),
      }),
      run: async (context, { analyte }) => {
        const trend = await this.labs.trend(context.userId, analyte);
        context.onStep({
          tool: 'get_lab_trend',
          detail: trend.name[context.locale],
        });
        const ids = new Map(
          [...context.documents].map(([alias, row]) => [row.id, alias]),
        );
        const texts = new Map<string, string[]>();
        const points = trend.points.slice(-MAX_POINTS);
        await Promise.all(
          [...new Set(points.map((p) => p.documentId))].map(async (id) => {
            const pages = await this.pages.list(context.userId, id);
            for (const page of pages) {
              texts.set(
                `${id}:${page.pageNo}`,
                plainText(page.text).split('\n'),
              );
            }
          }),
        );
        return {
          analyte: trend.name[context.locale],
          values: points.flatMap((point) => {
            const alias = ids.get(point.documentId);
            return alias
              ? [
                  {
                    doc: alias,
                    page: point.page,
                    date: point.date,
                    printed: point.printed,
                    // Only comparable in the same unit as `value`.
                    comparable: { value: point.value, unit: trend.unit },
                    refLow: point.refLow,
                    refHigh: point.refHigh,
                    flag: point.flag,
                    uncertain: point.confidence === 'low',
                    quote: lineOf(
                      texts.get(`${point.documentId}:${point.page}`) ?? [],
                      point,
                    ),
                  },
                ]
              : [];
          }),
        };
      },
    }),
  };

  definitions(names: readonly AgentToolName[]): LlmTool[] {
    return names.map((name) => {
      const { description, parameters } = this.tools[name];
      return { name, description, parameters };
    });
  }

  /** Mistakes go back to the model as text; it can try something else. */
  async run(
    allowed: readonly AgentToolName[],
    context: ToolContext,
    name: string,
    args: unknown,
  ): Promise<ToolResult> {
    const known = allowed.find((toolName) => toolName === name);
    if (!known) {
      return { error: 'unknown tool' };
    }
    const definition = this.tools[known];
    const parsed = z.safeParse(definition.parameters, args);
    if (!parsed.success) {
      return { error: 'invalid arguments' };
    }
    try {
      return await definition.run(context, parsed.data);
    } catch (error) {
      if (error instanceof HttpException) {
        return { error: 'not found' };
      }
      throw error;
    }
  }

  private document(context: ToolContext, alias: string): DocumentRow {
    const row = context.documents.get(alias.trim().toUpperCase());
    if (!row) {
      throw new HttpException('not found', 404);
    }
    return row;
  }
}

export const titleOf = (row: DocumentRow) => row.title ?? row.originalName;

/** The line of the page the value was read from. */
export function lineOf(lines: string[], point: LabPointDto): string | null {
  const name = fold(point.printed.name);
  const value = String(point.printed.value);
  const hasValue = (line: string) =>
    line
      .replace(/(\d),(\d)/g, '$1.$2')
      .split(/[^\d.]+/)
      .some((n) => n !== '' && Number(n) === Number(value));
  const named = lines.filter((line) => fold(line).includes(name));
  return named.find(hasValue) ?? null;
}
