import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { RecordingsDto, UserDto } from '@consilium/shared';
import type { Response } from 'express';
import { concatMap, from, map, timer, zip } from 'rxjs';
import { ApiException } from '../common/errors/api.exception';
import { stream } from '../common/event-stream';
import type { RequestAuth } from '../modules/auth/auth.types';
import { CurrentAuth } from '../modules/auth/current-auth.decorator';
import { AllowInDemo } from '../modules/demo/demo.guard';
import { DEMO_FILES } from './demo-files';
import { pauses, readRecordings, type Recording } from './recordings';

/** Recorded consultations: the demo's answer to "ask anything". */
@Controller('recordings')
export class RecordingsController {
  private readonly recorded = readRecordings(DEMO_FILES).consultations;

  @Get()
  list(@CurrentAuth() { user }: RequestAuth): RecordingsDto {
    return {
      items: this.of(user).map(({ id, question, mode, specialistId }) => ({
        id,
        question,
        mode,
        specialistId,
      })),
    };
  }

  /** The same stream as a live run; no model is called. */
  @AllowInDemo()
  @UseGuards(ThrottlerGuard)
  @Post(':id/play')
  play(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id') id: string,
    @Res() res: Response,
  ): void {
    const recording = this.of(user).find((r) => r.id === id);
    if (!recording) {
      throw new ApiException(HttpStatus.NOT_FOUND, 'not_found', 'Not found');
    }
    const { events } = recording;
    stream(
      res,
      zip(from(events), from(pauses(events))).pipe(
        concatMap(([{ event }, pause]) => timer(pause).pipe(map(() => event))),
      ),
    );
  }

  /** They cite the demo patient's documents, so nobody else gets them. */
  private of(user: UserDto): Recording[] {
    return user.isDemo ? this.recorded[user.locale] : [];
  }
}
