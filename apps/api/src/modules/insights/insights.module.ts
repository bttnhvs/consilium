import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import {
  type InsightPatch,
  insightPatchSchema,
  type InsightsDto,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { MeasurementsModule } from '../measurements/measurements.module';
import { RemindersModule } from '../reminders/reminders.module';
import { LabsModule } from '../labs/labs.module';
import { InsightsRepository } from './insights.repository';
import { InsightsService } from './insights.service';

@Controller('insights')
export class InsightsController {
  constructor(private readonly insights: InsightsService) {}

  @Get()
  list(@CurrentAuth() auth: RequestAuth): Promise<InsightsDto> {
    return this.insights.list(auth.user.id);
  }

  @Patch(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  patch(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(insightPatchSchema)) body: InsightPatch,
  ): Promise<void> {
    return this.insights.setStatus(auth.user.id, id, body);
  }
}

@Module({
  imports: [LabsModule, MeasurementsModule, RemindersModule],
  controllers: [InsightsController],
  providers: [InsightsService, InsightsRepository, Clock],
  exports: [InsightsService],
})
export class InsightsModule {}
