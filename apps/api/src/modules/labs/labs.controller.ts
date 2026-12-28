import { Controller, Get, Query } from '@nestjs/common';
import {
  type LabAnalytesDto,
  type LabTrendDto,
  type LabTrendQuery,
  labTrendQuerySchema,
} from '@consilium/shared';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { LabsService } from './labs.service';

@Controller('labs')
export class LabsController {
  constructor(private readonly labs: LabsService) {}

  @Get('analytes')
  analytes(@CurrentAuth() auth: RequestAuth): Promise<LabAnalytesDto> {
    return this.labs.analytes(auth.user.id);
  }

  @Get('trend')
  trend(
    @CurrentAuth() auth: RequestAuth,
    @Query(new ZodValidationPipe(labTrendQuerySchema)) query: LabTrendQuery,
  ): Promise<LabTrendDto> {
    return this.labs.trend(auth.user.id, query.analyte);
  }
}
