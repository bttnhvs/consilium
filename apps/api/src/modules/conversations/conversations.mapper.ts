import type { AnswerCitationDto, TurnDto } from '@consilium/shared';
import type { HistoryTurn } from '../../agents/question-context';
import type { MessageRow } from '../../db/schema';
import type { ConversationsRepository } from './conversations.repository';

type CitationRow = Awaited<
  ReturnType<ConversationsRepository['citations']>
>[number];

const TITLE_LENGTH = 80;
/** Earlier turns the agent gets, so "and what about…" works. */
const HISTORY_TURNS = 3;
const HISTORY_ANSWER_CHARS = 1500;

/** The start of the question, cut at a word. */
export function titleFrom(question: string): string {
  const text = question.replace(/\s+/g, ' ').trim();
  if (text.length <= TITLE_LENGTH) {
    return text;
  }
  const cut = text.slice(0, TITLE_LENGTH);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > TITLE_LENGTH / 2 ? space : TITLE_LENGTH)}…`;
}

export function toTurns(
  rows: MessageRow[],
  citations: CitationRow[],
): TurnDto[] {
  const answers = new Map(rows.map((row) => [row.questionId, row]));
  return rows.flatMap((row): TurnDto[] => {
    if (row.role !== 'user') {
      return [];
    }
    const answer = answers.get(row.id);
    return [
      {
        id: row.id,
        question: row.content,
        status: row.status ?? 'failed',
        failure:
          row.status === 'failed' ? (row.failure ?? 'unavailable') : null,
        urgent: row.urgent,
        createdAt: row.createdAt.toISOString(),
        answer: answer?.answer
          ? {
              agentId: answer.agentId ?? '',
              body: answer.answer,
              citations: citations
                .filter((c) => c.messageId === answer.id)
                .map(toCitation),
              steps: answer.steps ?? [],
              parts: answer.parts ?? [],
              review: answer.review,
              durationMs: answer.durationMs ?? 0,
            }
          : null,
      },
    ];
  });
}

function toCitation(row: CitationRow): AnswerCitationDto {
  const { ref, documentId, docType, documentDate, institution } = row;
  return {
    ref,
    documentId,
    title: row.title ?? row.originalName,
    docType,
    documentDate,
    institution,
    page: row.page,
    quote: row.quote,
  };
}

/** Answered turns before the given question, oldest first. */
export function historyBefore(
  turns: TurnDto[],
  questionId: string,
): HistoryTurn[] {
  const index = turns.findIndex((turn) => turn.id === questionId);
  return turns
    .slice(0, index < 0 ? undefined : index)
    .flatMap(({ question, answer }) =>
      answer
        ? [
            {
              question,
              answer: [
                answer.body.lead,
                ...answer.body.findings.map((finding) => finding.text),
              ]
                .filter(Boolean)
                .join(' ')
                .slice(0, HISTORY_ANSWER_CHARS),
            },
          ]
        : [],
    )
    .slice(-HISTORY_TURNS);
}
