import { HttpException, Injectable } from '@nestjs/common';
import {
  type AnswerStep,
  type ConsultTool,
  isoDateSchema,
  type LabPointDto,
  type Locale,
  type MedicationDto,
  SEARCH_QUERY_MAX_LENGTH,
} from '@consilium/shared';
import * as z from 'zod/mini';
import type { DocumentRow } from '../../db/schema';
import { DocumentPagesRepository } from '../../modules/documents/document-pages.repository';
import { effectiveField } from '../../modules/documents/documents.mapper';
import { LabsService } from '../../modules/labs/labs.service';
import { fold } from '../../modules/search/query-words';
import { SearchService } from '../../modules/search/search.service';
import { plainText } from '../../modules/search/snippet';
import type { LlmTool } from '../../providers/llm/llm.types';

export type AgentToolName = Exclude<ConsultTool, 'context'>;

/** Who is asking. The server fills this in; the model never sees the ids. */
export interface ToolContext {
  userId: string;
  locale: Locale;
  /** Documents the model may read, by the short id it knows them by. */
  documents: ReadonlyMap<string, DocumentRow>;
  medications: readonly MedicationDto[];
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
