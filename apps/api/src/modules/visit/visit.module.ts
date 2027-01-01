import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  type VisitExport,
  visitExportSchema,
  type VisitQuestionInput,
  visitQuestionInputSchema,
  type VisitSummaryDto,
  type VisitSummaryQuery,
  visitSummaryQuerySchema,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { AllowInDemo } from '../demo/demo.guard';
import { LabsModule } from '../labs/labs.module';
import { MeasurementsModule } from '../measurements/measurements.module';
import { ProfileModule } from '../profile/profile.module';
import { SymptomsModule } from '../symptoms/symptoms.module';
import { VisitRepository } from './visit.repository';
import { VisitService } from './visit.service';

@Controller()
export class VisitController {
  constructor(private readonly visit: VisitService) {}

  @Get('visit-summary')
  summary(
    @CurrentAuth() auth: RequestAuth,
    @Query(new ZodValidationPipe(visitSummaryQuerySchema))
    { locale }: VisitSummaryQuery,
  ): Promise<VisitSummaryDto> {
    return this.visit.summary(auth.user.id, locale);
  }

  /** Made on request and sent once; nothing of it is kept. */
  @AllowInDemo()
  @Post('export/visit-summary')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async pdf(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(visitExportSchema)) body: VisitExport,
  ): Promise<StreamableFile> {
    const pdf = await this.visit.pdf(auth.user.id, body);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: 'attachment; filename="consilium-vizit.pdf"',
      length: pdf.length,
    });
  }

  @Post('visit-questions')
  @HttpCode(HttpStatus.NO_CONTENT)
  add(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(visitQuestionInputSchema))
    body: VisitQuestionInput,
  ): Promise<void> {
    return this.visit.addQuestion(auth.user.id, body);
  }

  @Delete('visit-questions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.visit.deleteQuestion(auth.user.id, id);
  }
}

@Module({
  imports: [LabsModule, MeasurementsModule, ProfileModule, SymptomsModule],
  controllers: [VisitController],
  providers: [VisitService, VisitRepository, Clock],
})
export class VisitModule {}
