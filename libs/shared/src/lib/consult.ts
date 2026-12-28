import * as z from 'zod/mini';
import type { DocType } from './documents';

export const QUESTION_MAX_LENGTH = 1000;

/** POST /conversations and POST /conversations/:id/messages */
export const questionSchema = z.object({
  question: z
    .string()
    .check(z.trim(), z.minLength(1), z.maxLength(QUESTION_MAX_LENGTH)),
});
export type QuestionInput = z.infer<typeof questionSchema>;

/**
 * Where a statement comes from. `documents` always has citations, `profile`
 * is what the user entered, `general` is general medical knowledge.
 */
export const findingBases = ['documents', 'profile', 'general'] as const;
export type FindingBasis = (typeof findingBases)[number];

export interface AnswerFinding {
  title: string | null;
  text: string;
  basis: FindingBasis;
  /** Out of range or otherwise worth noticing. */
  attention: boolean;
  /**
   * Numbers of the citations. One that is missing from `citations` belonged
   * to a document the user has deleted since.
   */
  refs: number[];
}

export interface AnswerBody {
  lead: string | null;
  findings: AnswerFinding[];
  /** What would be needed for the answer but is not in the documents. */
  missing: string[];
  /** Questions to ask the doctor. */
  questions: string[];
  /** Statements left out because their source could not be verified. */
  omitted: number;
}

export interface AnswerCitationDto {
  ref: number;
  documentId: string;
  title: string;
  docType: DocType | null;
  documentDate: string | null;
  institution: string | null;
  page: number;
  /** Word for word from the page. */
  quote: string;
}

/** What the agent looked at. `context`: profile and list of documents. */
export const consultTools = [
  'context',
  'search_documents',
  'get_document',
  'get_document_pages',
  'get_lab_trend',
] as const;
export type ConsultTool = (typeof consultTools)[number];

export interface AnswerStep {
  tool: ConsultTool;
  /** Search words, document title or analyte name. */
  detail: string | null;
}

export interface AnswerDto {
  agentId: string;
  body: AnswerBody;
  citations: AnswerCitationDto[];
  steps: AnswerStep[];
  durationMs: number;
}

/** physical: call 112; crisis: thoughts of self-harm. */
export type UrgentKind = 'physical' | 'crisis';

/** One question with its answer. */
export interface TurnDto {
  id: string;
  question: string;
  status: 'running' | 'answered' | 'failed';
  urgent: UrgentKind | null;
  answer: AnswerDto | null;
  createdAt: string;
}

export interface ConversationDto {
  id: string;
  title: string;
  turns: TurnDto[];
}

export interface ConversationListItemDto {
  id: string;
  title: string;
  updatedAt: string;
}

/** GET /conversations */
export interface ConversationListDto {
  items: ConversationListItemDto[];
  /** Questions allowed per day and still left today. */
  dailyLimit: number;
  remaining: number;
}

/**
 * SSE events of POST /conversations/:id/messages. `runId` is the turn id.
 * The answer comes whole in `done`, because it is checked before it is shown.
 */
export type ConsultEvent =
  | { type: 'safety_notice'; runId: string; data: { kind: UrgentKind } }
  | { type: 'agent_started'; runId: string; agentId: string; data: null }
  | { type: 'tool_called'; runId: string; agentId: string; data: AnswerStep }
  | { type: 'agent_finished'; runId: string; agentId: string; data: null }
  | { type: 'done'; runId: string; data: TurnDto }
  | { type: 'error'; runId: string; data: TurnDto };
