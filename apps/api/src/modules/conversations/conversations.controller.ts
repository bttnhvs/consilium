import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import {
  type ConsultEvent,
  type ConversationDto,
  type ConversationListDto,
  type ConversationInput,
  conversationInputSchema,
  type ConversationListItemDto,
  type QuestionInput,
  questionSchema,
} from '@consilium/shared';
import type { Response } from 'express';
import type { Observable } from 'rxjs';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { ConversationsService } from './conversations.service';

/** Keeps proxies from closing the stream while the model thinks. */
const HEARTBEAT_MS = 15_000;

@Controller('conversations')
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(@CurrentAuth() auth: RequestAuth): Promise<ConversationListDto> {
    return this.conversations.list(auth.user.id);
  }

  /** Only names the conversation; the question is then sent to it. */
  @Post()
  create(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(conversationInputSchema))
    body: ConversationInput,
  ): Promise<ConversationListItemDto> {
    return this.conversations.create(auth.user.id, body);
  }

  @Get(':id')
  get(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ConversationDto> {
    return this.conversations.get(auth.user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.conversations.delete(auth.user.id, id);
  }

  /**
   * Sends a question; the response is a stream of ConsultEvent (SSE). Errors
   * before the run starts are ordinary JSON errors.
   */
  @Post(':id/messages')
  async ask(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(questionSchema)) body: QuestionInput,
    @Res() res: Response,
  ): Promise<void> {
    stream(res, await this.conversations.ask(auth.user, id, body.question));
  }

  /** Runs a failed question again. */
  @Post(':id/messages/:messageId/retry')
  async retry(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Res() res: Response,
  ): Promise<void> {
    stream(res, await this.conversations.retry(auth.user, id, messageId));
  }
}

/** @Sse only works with GET, so the stream is written by hand. */
function stream(res: Response, events: Observable<ConsultEvent>): void {
  res.status(HttpStatus.OK).set({
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'private, no-store, no-transform',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS);
  const subscription = events.subscribe({
    next: (event) => res.write(`data: ${JSON.stringify(event)}\n\n`),
    complete: () => {
      clearInterval(heartbeat);
      res.end();
    },
  });
  // The run itself goes on; its answer is saved.
  res.on('close', () => {
    clearInterval(heartbeat);
    subscription.unsubscribe();
  });
}
