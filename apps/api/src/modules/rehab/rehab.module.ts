import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Module,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  pastDateSchema,
  type RehabDto,
  type RehabExerciseInput,
  rehabExerciseInputSchema,
  type RehabLog,
  rehabLogSchema,
  type RehabPlanInput,
  rehabPlanInputSchema,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { DocumentsModule } from '../documents/documents.module';
import { RehabRepository } from './rehab.repository';
import { RehabService } from './rehab.service';

const planPipe = new ZodValidationPipe(rehabPlanInputSchema);
const exercisePipe = new ZodValidationPipe(rehabExerciseInputSchema);

@Controller()
export class RehabController {
  constructor(private readonly rehab: RehabService) {}

  @Get('rehab-plans')
  get(@CurrentAuth() { user }: RequestAuth): Promise<RehabDto> {
    return this.rehab.get(user.id);
  }

  @Post('rehab-plans')
  @HttpCode(HttpStatus.NO_CONTENT)
  addPlan(
    @CurrentAuth() { user }: RequestAuth,
    @Body(planPipe) body: RehabPlanInput,
  ): Promise<void> {
    return this.rehab.addPlan(user.id, body);
  }

  @Put('rehab-plans/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  updatePlan(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(planPipe) body: RehabPlanInput,
  ): Promise<void> {
    return this.rehab.updatePlan(user.id, id, body);
  }

  @Post('rehab-plans/:id/close')
  @HttpCode(HttpStatus.NO_CONTENT)
  closePlan(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.rehab.closePlan(user.id, id);
  }

  @Delete('rehab-plans/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deletePlan(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.rehab.deletePlan(user.id, id);
  }

  @Post('rehab-plans/:id/exercises')
  @HttpCode(HttpStatus.NO_CONTENT)
  addExercise(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(exercisePipe) body: RehabExerciseInput,
  ): Promise<void> {
    return this.rehab.addExercise(user.id, id, body);
  }

  @Put('rehab-exercises/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateExercise(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(exercisePipe) body: RehabExerciseInput,
  ): Promise<void> {
    return this.rehab.updateExercise(user.id, id, body);
  }

  @Delete('rehab-exercises/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  endExercise(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.rehab.endExercise(user.id, id);
  }

  @Put('rehab-exercises/:id/log/:day')
  @HttpCode(HttpStatus.NO_CONTENT)
  setTimes(
    @CurrentAuth() { user }: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('day', new ZodValidationPipe(pastDateSchema)) day: string,
    @Body(new ZodValidationPipe(rehabLogSchema)) { times }: RehabLog,
  ): Promise<void> {
    return this.rehab.setTimes(user.id, id, day, times);
  }
}

@Module({
  imports: [DocumentsModule],
  controllers: [RehabController],
  providers: [RehabService, RehabRepository, Clock],
  exports: [RehabService],
})
export class RehabModule {}
