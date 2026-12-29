import type { TurnDto } from '@consilium/shared';
import type { HistoryTurn } from '../../agents/question-context';
import type { MessageRow } from '../../db/schema';
import type { MeasurementSeries } from '../measurements/measurements.service';
import { DAY_MS } from '../measurements/summary';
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
  counts: SeriesCounts = new Map(),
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
                .flatMap((c) => toCitation(c, counts) ?? []),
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

/** Null for a source that is gone. */
function toCitation(row: CitationRow, counts: SeriesCounts) {
  const { ref, kind, from, to } = row;
  if (kind && from && to) {
    return {
      type: 'measurements' as const,
      ref,
      kind,
      days: Math.round((to.getTime() - from.getTime()) / DAY_MS),
      from: from.toISOString(),
      to: to.toISOString(),
      count: counts.get(seriesKey({ kind, from, to })) ?? 0,
    };
  }
  const { documentId, page, quote, docType, documentDate, institution } = row;
  if (!documentId || page === null || quote === null) {
    return null;
  }
  return {
    type: 'document' as const,
    ref,
    documentId,
    title: row.title ?? row.originalName ?? '',
    docType,
    documentDate,
    institution,
    page,
    quote,
  };
}

/** How many readings each cited series still has, by `seriesKey`. */
export type SeriesCounts = ReadonlyMap<string, number>;

export const seriesKey = ({ kind, from, to }: MeasurementSeries): string =>
  `${kind}|${from.getTime()}|${to.getTime()}`;

/** The cited measurement series, each once. */
export function citedSeries(rows: CitationRow[]): MeasurementSeries[] {
  const series = rows.flatMap(({ kind, from, to }) =>
    kind && from && to ? [{ kind, from, to }] : [],
  );
  return [...new Map(series.map((s) => [seriesKey(s), s])).values()];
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
