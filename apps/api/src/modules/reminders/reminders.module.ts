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
  type ReminderCreate,
  reminderCreateSchema,
  type ReminderDismiss,
  reminderDismissSchema,
  type ReminderDone,
  reminderDoneSchema,
  type ReminderInput,
  reminderInputSchema,
  type RemindersDto,
} from '@consilium/shared';
import { Clock } from '../../common/clock';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { DocumentsModule } from '../documents/documents.module';
import { ProfileModule } from '../profile/profile.module';
import { RemindersRepository } from './reminders.repository';
import { RemindersService } from './reminders.service';

@Controller('reminders')
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Get()
  list(@CurrentAuth() auth: RequestAuth): Promise<RemindersDto> {
    return this.reminders.list(auth.user.id);
  }

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  add(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(reminderCreateSchema)) body: ReminderCreate,
  ): Promise<void> {
    return this.reminders.add(auth.user.id, body);
  }

  @Post('suggestions/dismiss')
  @HttpCode(HttpStatus.NO_CONTENT)
  dismiss(
    @CurrentAuth() auth: RequestAuth,
    @Body(new ZodValidationPipe(reminderDismissSchema)) body: ReminderDismiss,
  ): Promise<void> {
    return this.reminders.dismiss(auth.user.id, body.key);
  }

  @Put(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  update(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(reminderInputSchema)) body: ReminderInput,
  ): Promise<void> {
    return this.reminders.update(auth.user.id, id, body);
  }

  @Post(':id/done')
  @HttpCode(HttpStatus.NO_CONTENT)
  done(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(reminderDoneSchema)) body: ReminderDone,
  ): Promise<void> {
    return this.reminders.complete(auth.user.id, id, body.doneOn);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(
    @CurrentAuth() auth: RequestAuth,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.reminders.delete(auth.user.id, id);
  }
}

@Module({
  imports: [DocumentsModule, ProfileModule],
  controllers: [RemindersController],
  providers: [RemindersService, RemindersRepository, Clock],
  exports: [RemindersService, RemindersRepository],
})
export class RemindersModule {}
