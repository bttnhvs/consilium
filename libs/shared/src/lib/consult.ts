import * as z from 'zod/mini';
import type { DocType } from './documents';
import type { MeasurementKind } from './measurements';

export const QUESTION_MAX_LENGTH = 1000;

const question = z
  .string()
  .check(z.trim(), z.minLength(1), z.maxLength(QUESTION_MAX_LENGTH));

/** POST /conversations/:id/messages */
export const questionSchema = z.object({ question });
export type QuestionInput = z.infer<typeof questionSchema>;

/** consilium: the app picks up to three specialists for each question. */
export const consultModes = ['consilium', 'single'] as const;
export type ConsultMode = (typeof consultModes)[number];

/** POST /conversations: who answers is fixed for the whole conversation. */
export const conversationInputSchema = z
  .object({
    question,
    mode: z.enum(consultModes),
    /** An id from GET /agents; only in single mode. */
    specialistId: z.nullable(z.string().check(z.maxLength(50))),
  })
  .check(
    z.refine(
      ({ mode, specialistId }) => (mode === 'single') === !!specialistId,
    ),
  );
export type ConversationInput = z.infer<typeof conversationInputSchema>;

/**
 * Where a statement comes from. `documents` (documents and home
 * measurements) always has citations, `profile`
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
  /** Consilium summary only: the specialists who found this. */
  said?: string[];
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

export interface DocumentCitationDto {
  type: 'document';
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

/** Home measurements of a period; GET /measurements/series has them. */
export interface MeasurementCitationDto {
  type: 'measurements';
  ref: number;
  kind: MeasurementKind;
  days: number;
  from: string;
  to: string;
  /** Readings the user has not deleted since. */
  count: number;
}

export type AnswerCitationDto = DocumentCitationDto | MeasurementCitationDto;

/** What the agent looked at. `context`: profile and list of documents. */
export const consultTools = [
  'context',
  'search_documents',
  'get_document',
  'get_document_pages',
  'get_lab_trend',
  'get_medications',
  'get_measurements',
  'get_symptoms',
  'get_photos',
  'get_rehab_plan',
] as const;
export type ConsultTool = (typeof consultTools)[number];

export interface AnswerStep {
  tool: ConsultTool;
  /** Search words, document title, analyte name or MeasurementKind. */
  detail: string | null;
}

/** What one specialist of a consilium said. */
export interface AnswerPart {
  agentId: string;
  /** Their part of the question. */
  task: string;
  /** Null when this specialist could not answer. */
  body: AnswerBody | null;
  steps: AnswerStep[];
}

export const reviewRules = [
  'medication',
  'diagnosis',
  'certainty',
  'alarm',
] as const;

/** A statement the safety check took out or reworded. */
export interface ReviewChange {
  rule: (typeof reviewRules)[number];
  action: 'removed' | 'reworded';
}

export interface AnswerDto {
  /** Who signs it: the specialist, or the GP who sums a consilium up. */
  agentId: string;
  body: AnswerBody;
  citations: AnswerCitationDto[];
  steps: AnswerStep[];
  /** The specialists of a consilium, failed ones too; else empty. */
  parts: AnswerPart[];
  /** Null for answers made before there was a safety check. */
  review: ReviewChange[] | null;
  durationMs: number;
}

/** physical: call 112; crisis: thoughts of self-harm. */
export type UrgentKind = 'physical' | 'crisis';

/** unreviewed: there was an answer, but the safety check could not run. */
export type FailureKind = 'unavailable' | 'unreviewed';

/** One question with its answer. */
export interface TurnDto {
  id: string;
  question: string;
  status: 'running' | 'answered' | 'failed';
  /** Set when `status` is failed. */
  failure: FailureKind | null;
  urgent: UrgentKind | null;
  answer: AnswerDto | null;
  createdAt: string;
}

export interface ConversationDto {
  id: string;
  title: string;
  mode: ConsultMode;
  specialistId: string | null;
  turns: TurnDto[];
}

export interface ConversationListItemDto {
  id: string;
  title: string;
  mode: ConsultMode;
  specialistId: string | null;
  updatedAt: string;
}

/** GET /conversations */
export interface ConversationListDto {
  items: ConversationListItemDto[];
  /** Questions allowed per day and still left today. */
  dailyLimit: number;
  remaining: number;
}

/** Steps of a run that are not specialists; an event names them as agentId. */
export const consultStages = ['router', 'synthesis', 'review'] as const;

/**
 * SSE events of POST /conversations/:id/messages. `runId` is the turn id.
 * The answer comes whole in `done`, because it is checked before it is shown.
 */
export type ConsultEvent =
  | { type: 'safety_notice'; runId: string; data: { kind: UrgentKind } }
  | {
      type: 'agent_started';
      runId: string;
      agentId: string;
      data: { task: string | null };
    }
  | {
      type: 'router_decision';
      runId: string;
      data: { agents: { agentId: string; task: string }[] };
    }
  | { type: 'tool_called'; runId: string; agentId: string; data: AnswerStep }
  | {
      type: 'agent_finished';
      runId: string;
      agentId: string;
      data: { ok: boolean };
    }
  | { type: 'done'; runId: string; data: TurnDto }
  | { type: 'error'; runId: string; data: TurnDto };
