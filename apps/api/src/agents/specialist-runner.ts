import { Injectable, Logger } from '@nestjs/common';
import type { AnswerBody, AnswerStep, Locale } from '@consilium/shared';
import { Clock } from '../common/clock';
import type { DocumentRow } from '../db/schema';
import { DocumentPagesRepository } from '../modules/documents/document-pages.repository';
import { DocumentsRepository } from '../modules/documents/documents.repository';
import { LabsService } from '../modules/labs/labs.service';
import { ProfileService } from '../modules/profile/profile.service';
import { LlmService } from '../providers/llm/llm.service';
import { LlmUnavailableError } from '../providers/llm/llm.types';
import {
  type SpecialistAnswer,
  specialistAnswerSchema,
} from './answer/answer.schema';
import {
  checkAnswer,
  type CheckedAnswer,
  type CitableDocument,
  isEmptyAnswer,
  type VerifiedCitation,
} from './answer/check-answer';
import { type HistoryTurn, questionContext } from './question-context';
import { SPECIALIST_RULES } from './specialists/rules.prompt';
import type { Specialist } from './specialists/specialist.types';
import { AgentTools } from './tools/agent-tools';

const MAX_TOOL_ROUNDS = 6;
/** After this the model has to answer with what it has. */
const MAX_DURATION_MS = 90_000;
/** Documents listed for the model; the rest is reachable by nothing. */
const MAX_DOCUMENTS = 100;

export interface SpecialistRun {
  userId: string;
  locale: Locale;
  conversationId: string;
  /** The question's message id. */
  messageId: string;
  question: string;
  history: HistoryTurn[];
  onStep(step: AnswerStep): void;
}

export interface SpecialistResult {
  body: AnswerBody;
  citations: VerifiedCitation[];
  steps: AnswerStep[];
  /** The model noticed signs of an emergency. */
  urgent: boolean;
}

/** Runs one specialist and lets only checked statements through. */
@Injectable()
export class SpecialistRunner {
  private readonly logger = new Logger(SpecialistRunner.name);

  constructor(
    private readonly llm: LlmService,
    private readonly tools: AgentTools,
    private readonly documents: DocumentsRepository,
    private readonly pages: DocumentPagesRepository,
    private readonly labs: LabsService,
    private readonly profile: ProfileService,
    private readonly clock: Clock,
  ) {}

  async run(
    specialist: Specialist,
    run: SpecialistRun,
  ): Promise<SpecialistResult> {
    const steps: AnswerStep[] = [];
    const onStep = (step: AnswerStep) => {
      const repeated = steps.some(
        (s) => s.tool === step.tool && s.detail === step.detail,
      );
      if (!repeated) {
        steps.push(step);
        run.onStep(step);
      }
    };
    onStep({ tool: 'context', detail: null });

    const [rows, analytes, profile] = await Promise.all([
      this.documents.list(run.userId),
      this.labs.analytes(run.userId),
      this.profile.get(run.userId),
    ]);
    const ready = rows
      .filter((row) => row.status === 'ready')
      .slice(0, MAX_DOCUMENTS);
    const documents: ReadonlyMap<string, DocumentRow> = new Map(
      ready.map((row, index) => [`D${index + 1}`, row]),
    );
    const context = {
      userId: run.userId,
      locale: run.locale,
      documents,
      onStep,
    };

    const check = async (answer: SpecialistAnswer) =>
      checkAnswer(answer, await this.cited(run.userId, answer, documents));

    const answer = await this.llm.agent({
      userId: run.userId,
      conversationId: run.conversationId,
      messageId: run.messageId,
      agentId: specialist.id,
      tier: specialist.modelTier,
      effort: specialist.effort,
      system: `${specialist.systemPrompt}\n\n${SPECIALIST_RULES}`,
      content: [
        {
          kind: 'text',
          text: questionContext({
            today: this.clock.now(),
            locale: run.locale,
            profile,
            documents,
            unread: rows.length - ready.length,
            analytes: analytes.items,
            history: run.history,
            question: run.question,
          }),
        },
      ],
      schema: specialistAnswerSchema,
      tools: this.tools.definitions(specialist.tools),
      maxToolRounds: MAX_TOOL_ROUNDS,
      maxDurationMs: MAX_DURATION_MS,
      runTool: (name, args) =>
        this.tools.run(specialist.tools, context, name, args),
      check: async (draft) => {
        const { problems } = await check(draft);
        return problems.length > 0 ? repairRequest(problems) : null;
      },
    });

    const checked = await check(answer);
    this.log(specialist, run, checked);
    if (isEmptyAnswer(checked)) {
      throw new LlmUnavailableError('nothing in the answer could be verified');
    }
    const { body, citations } = checked;
    return { body, citations, steps, urgent: answer.urgent };
  }

  /** The documents an answer cites, with their pages. */
  private async cited(
    userId: string,
    answer: SpecialistAnswer,
    documents: ReadonlyMap<string, DocumentRow>,
  ): Promise<ReadonlyMap<string, CitableDocument>> {
    const aliases = new Set(
      answer.findings.flatMap((finding) =>
        finding.citations.map((c) => c.doc.trim().toUpperCase()),
      ),
    );
    const cited = new Map<string, CitableDocument>();
    await Promise.all(
      [...aliases].map(async (alias) => {
        const row = documents.get(alias);
        if (row) {
          const pages = await this.pages.list(userId, row.id);
          cited.set(alias, { documentId: row.id, pages });
        }
      }),
    );
    return cited;
  }

  private log(
    specialist: Specialist,
    run: SpecialistRun,
    { body, citations }: CheckedAnswer,
  ): void {
    this.logger.log(
      {
        agentId: specialist.id,
        messageId: run.messageId,
        findings: body.findings.length,
        citations: citations.length,
        omitted: body.omitted,
      },
      'Answer checked',
    );
  }
}

const repairRequest = (problems: string[]) =>
  `The check found these problems:\n${problems.map((p) => `- ${p}`).join('\n')}\n\nReturn the whole answer again with these corrected. Drop a statement if you cannot support it.`;
