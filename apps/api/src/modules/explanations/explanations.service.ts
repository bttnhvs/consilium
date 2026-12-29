import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import type { DocumentDetailDto, UserDto } from '@consilium/shared';
import { ApiException } from '../../common/errors/api.exception';
import type { DocumentRow } from '../../db/schema';
import {
  pagesAsDocument,
  SUMMARY_LANGUAGE,
} from '../../ingestion/prompts/document-text';
import { LlmService } from '../../providers/llm/llm.service';
import {
  LlmRefusalError,
  LlmUnavailableError,
} from '../../providers/llm/llm.types';
import { DocumentPagesRepository } from '../documents/document-pages.repository';
import { toDetail } from '../documents/documents.mapper';
import { DocumentsRepository } from '../documents/documents.repository';
import { checkExplanation } from './check-explanation';
import { EXPLAIN_SYSTEM, explanationOutputSchema } from './explain.prompt';

/** "Magyarázd el közérthetően": made on request, then stored. */
@Injectable()
export class ExplanationsService {
  private readonly logger = new Logger(ExplanationsService.name);
  /** A second click joins the first instead of paying for another call. */
  private readonly running = new Map<string, Promise<DocumentDetailDto>>();

  constructor(
    private readonly documents: DocumentsRepository,
    private readonly pages: DocumentPagesRepository,
    private readonly llm: LlmService,
  ) {}

  async explain(user: UserDto, id: string): Promise<DocumentDetailDto> {
    const row = await this.documents.findById(user.id, id);
    if (!row) {
      throw new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');
    }
    if (row.explanation) {
      return toDetail(row);
    }
    if (!user.aiConsentAt) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        'consent_required',
        'AI consent required before explaining',
      );
    }
    if (row.status !== 'ready') {
      throw notReady();
    }
    const running = this.running.get(id);
    if (running) {
      return running;
    }
    const run = this.create(user, row).finally(() => this.running.delete(id));
    this.running.set(id, run);
    return run;
  }

  private async create(
    user: UserDto,
    row: DocumentRow,
  ): Promise<DocumentDetailDto> {
    const pages = await this.pages.list(user.id, row.id);
    const text = pages.map((page) => page.text).join('\n\n');
    const language = SUMMARY_LANGUAGE[user.locale] ?? 'Hungarian';
    try {
      const output = await this.llm.agent({
        userId: user.id,
        documentId: row.id,
        agentId: 'document.explain',
        tier: 'standard',
        effort: 'low',
        system: EXPLAIN_SYSTEM,
        schema: explanationOutputSchema,
        content: [
          {
            kind: 'text',
            text: `<document>\n${pagesAsDocument(pages)}\n</document>\n\nLanguage: ${language}.`,
          },
        ],
        tools: [],
        maxToolRounds: 0,
        maxDurationMs: 60_000,
        runTool: () => Promise.resolve({ error: 'unknown tool' }),
        check: async (draft) => {
          const { problems } = checkExplanation(draft, text);
          return problems.length > 0
            ? `Correct these and return the whole explanation again:\n${problems.join('\n')}`
            : null;
        },
      });
      const { explanation } = checkExplanation(output, text);
      if (explanation.paragraphs.length === 0) {
        throw new LlmUnavailableError('nothing in the explanation holds');
      }
      const saved = await this.documents.setExplanation(
        user.id,
        row.id,
        row.processedAt,
        explanation,
      );
      if (!saved) {
        throw notReady(); // deleted or read again in the meantime
      }
      return toDetail(saved);
    } catch (error) {
      if (
        error instanceof LlmUnavailableError ||
        error instanceof LlmRefusalError
      ) {
        this.logger.warn(
          { documentId: row.id, errorName: error.name },
          'Explanation failed',
        );
        throw new ApiException(
          HttpStatus.SERVICE_UNAVAILABLE,
          'ai_unavailable',
          'AI service unavailable',
        );
      }
      throw error;
    }
  }
}

const notReady = () =>
  new ApiException(
    HttpStatus.CONFLICT,
    'conflict',
    'Document is not ready to be explained',
  );
