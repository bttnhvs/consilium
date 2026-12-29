import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import type {
  ConsultEvent,
  ConversationDto,
  ConversationInput,
  ConversationListDto,
  ConversationListItemDto,
  TurnDto,
  UserDto,
} from '@consilium/shared';
import { type Observable, ReplaySubject } from 'rxjs';
import { detectUrgent } from '../../agents/safety/emergency';
import { ConsultPipeline } from '../../agents/consult-pipeline';
import { ReviewUnavailableError } from '../../agents/review/safety-reviewer';
import { findSpecialist } from '../../agents/specialists';
import { Clock } from '../../common/clock';
import { ApiException } from '../../common/errors/api.exception';
import { withTimeout } from '../../common/with-timeout';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import type { ConversationRow, MessageRow } from '../../db/schema';
import { MeasurementsService } from '../measurements/measurements.service';
import {
  citedSeries,
  historyBefore,
  seriesKey,
  titleFrom,
  toTurns,
} from './conversations.mapper';
import {
  ConversationsRepository,
  type Refusal,
  type RunStart,
} from './conversations.repository';
import { dayOf } from './day';

/** A run is given up after this long, so the user can try again. */
export const RUN_TIMEOUT_MS = 5 * 60_000;
/** Older than any live run: it was cut off by a restart. */
const STALE_MS = RUN_TIMEOUT_MS + 60_000;

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    private readonly repository: ConversationsRepository,
    private readonly pipeline: ConsultPipeline,
    private readonly measurements: MeasurementsService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async list(userId: string): Promise<ConversationListDto> {
    await this.giveUpStale(userId);
    const [rows, used] = await Promise.all([
      this.repository.list(userId),
      this.repository.usedToday(userId, dayOf(this.clock.now())),
    ]);
    const dailyLimit = this.config.DAILY_QUESTION_LIMIT;
    return {
      items: rows.map(toItem),
      dailyLimit,
      remaining: Math.max(0, dailyLimit - used),
    };
  }

  async create(
    userId: string,
    { question, mode, specialistId }: ConversationInput,
  ): Promise<ConversationListItemDto> {
    if (specialistId && !findSpecialist(specialistId)) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        'validation_failed',
        'Unknown specialist',
      );
    }
    return toItem(
      await this.repository.create(userId, {
        title: titleFrom(question),
        mode,
        specialistId,
      }),
    );
  }

  async get(userId: string, id: string): Promise<ConversationDto> {
    await this.giveUpStale(userId);
    const conversation = await this.require(userId, id);
    return {
      id,
      title: conversation.title,
      mode: conversation.mode,
      specialistId: conversation.specialistId,
      turns: await this.turns(userId, id),
    };
  }

  async delete(userId: string, id: string): Promise<void> {
    if (!(await this.repository.delete(userId, id))) {
      throw notFound();
    }
  }

  /**
   * Stores the question and starts the agent. The run does not depend on
   * the returned stream: if the client leaves, the answer is still saved.
   */
  async ask(
    user: UserDto,
    conversationId: string,
    question: string,
  ): Promise<Observable<ConsultEvent>> {
    const run = await this.prepare(user, conversationId);
    const message = accepted(
      await this.repository.ask(user.id, run, {
        content: question,
        urgent: detectUrgent(question),
      }),
    );
    return this.start(user, message, run.day);
  }

  async retry(
    user: UserDto,
    conversationId: string,
    questionId: string,
  ): Promise<Observable<ConsultEvent>> {
    const run = await this.prepare(user, conversationId);
    const message = accepted(
      await this.repository.retry(user.id, run, questionId),
    );
    return this.start(user, message, run.day);
  }

  private async prepare(
    user: UserDto,
    conversationId: string,
  ): Promise<RunStart> {
    if (!user.aiConsentAt) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        'consent_required',
        'AI consent required before asking',
      );
    }
    await this.require(user.id, conversationId);
    await this.giveUpStale(user.id);
    const startedAt = this.clock.now();
    return {
      conversationId,
      startedAt,
      day: dayOf(startedAt),
      dailyLimit: this.config.DAILY_QUESTION_LIMIT,
    };
  }

  private start(
    user: UserDto,
    message: MessageRow,
    day: string,
  ): Observable<ConsultEvent> {
    const events = new ReplaySubject<ConsultEvent>();
    void this.run(user, message, day, (event) => events.next(event))
      .catch((error: unknown) => {
        // Only when the outcome itself could not be saved or read.
        this.logger.error(
          { messageId: message.id, errorName: nameOf(error) },
          'Run could not be closed',
        );
      })
      .finally(() => events.complete());
    return events;
  }

  private async run(
    user: UserDto,
    message: MessageRow,
    day: string,
    emit: (event: ConsultEvent) => void,
  ): Promise<void> {
    const runId = message.id;
    const { conversationId } = message;
    const started = this.clock.now().getTime();
    if (message.urgent) {
      emit({ type: 'safety_notice', runId, data: { kind: message.urgent } });
    }
    let failed = false;
    try {
      const conversation = await this.require(user.id, conversationId);
      const turns = await this.turns(user.id, conversationId);
      const result = await withTimeout(
        this.pipeline.answer({
          mode: conversation.mode,
          specialistId: conversation.specialistId,
          userId: user.id,
          locale: user.locale,
          conversationId,
          messageId: message.id,
          question: message.content,
          history: historyBefore(turns, message.id),
          emit: (event) => emit({ ...event, runId }),
        }),
        RUN_TIMEOUT_MS,
      );
      const { urgent, ...answer } = result;
      await this.repository.finish(user.id, message, {
        ...answer,
        urgent: message.urgent ?? (urgent ? 'physical' : null),
        durationMs: this.clock.now().getTime() - started,
      });
    } catch (error) {
      failed = true;
      this.logger.warn(
        { messageId: message.id, errorName: nameOf(error) },
        'Question failed',
      );
      await this.repository.fail(
        user.id,
        message,
        day,
        error instanceof ReviewUnavailableError ? 'unreviewed' : 'unavailable',
      );
    }
    const turn = (await this.turns(user.id, conversationId)).find(
      ({ id }) => id === message.id,
    );
    if (turn) {
      emit({ type: failed ? 'error' : 'done', runId, data: turn });
    }
  }

  private async turns(userId: string, id: string): Promise<TurnDto[]> {
    const rows = await this.repository.messages(userId, id);
    const citations = await this.repository.citations(
      userId,
      rows.filter((row) => row.role === 'assistant').map((row) => row.id),
    );
    const counts = new Map(
      await Promise.all(
        citedSeries(citations).map(async (series) => {
          const { readings } = await this.measurements.series(userId, series);
          return [seriesKey(series), readings.length] as const;
        }),
      ),
    );
    return toTurns(rows, citations, counts);
  }

  private async giveUpStale(userId: string): Promise<void> {
    const now = this.clock.now();
    const before = new Date(now.getTime() - STALE_MS);
    await this.repository.giveUpStale(userId, before, dayOf(now));
  }

  private async require(userId: string, id: string): Promise<ConversationRow> {
    const row = await this.repository.find(userId, id);
    if (!row) {
      throw notFound();
    }
    return row;
  }
}

const notFound = () =>
  new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');

/** Never the message: it could quote what the model or the user wrote. */
const nameOf = (error: unknown) =>
  error instanceof Error ? error.name : 'unknown';

function toItem(row: ConversationRow): ConversationListItemDto {
  return {
    id: row.id,
    title: row.title,
    mode: row.mode,
    specialistId: row.specialistId,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function accepted(result: MessageRow | Refusal): MessageRow {
  switch (result) {
    case 'busy':
      throw new ApiException(
        HttpStatus.CONFLICT,
        'conflict',
        'Another question is being answered',
      );
    case 'limit':
      throw new ApiException(
        HttpStatus.TOO_MANY_REQUESTS,
        'question_limit',
        'Daily question limit reached',
      );
    case 'not_found':
      throw notFound();
    default:
      return result;
  }
}
