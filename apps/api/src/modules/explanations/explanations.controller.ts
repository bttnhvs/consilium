import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import type { DocumentDetailDto } from '@consilium/shared';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { ExplanationsService } from './explanations.service';

@Controller('documents/:id/explanation')
export class ExplanationsController {
  constructor(private readonly explanations: ExplanationsService) {}

  /** The document with its explanation; an existing one is returned as is. */
  @Post()
  @HttpCode(HttpStatus.OK)
  explain(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<DocumentDetailDto> {
    return this.explanations.explain(auth.user, id);
  }
}
