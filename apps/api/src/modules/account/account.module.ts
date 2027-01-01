import { Readable } from 'node:stream';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Module,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import {
  type AccountDelete,
  accountDeleteSchema,
  type UsageDto,
} from '@consilium/shared';
import type { Response } from 'express';
import { Clock } from '../../common/clock';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import { AuthModule } from '../auth/auth.module';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { SessionCookieService } from '../auth/session-cookie.service';
import { dayOf } from '../conversations/day';
import { AccountRepository } from './account.repository';
import { AccountService } from './account.service';
import { usageItems } from './usage';
import { UsageRepository } from './usage.repository';
import { zip } from './zip';

@Controller()
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly usageRows: UsageRepository,
    private readonly cookies: SessionCookieService,
    private readonly clock: Clock,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  @Get('usage')
  async usage(@CurrentAuth() { user }: RequestAuth): Promise<UsageDto> {
    const today = dayOf(this.clock.now());
    const monthStart = `${today.slice(0, 7)}-01`;
    const [runs, days] = await Promise.all([
      this.usageRows.sinceDay(user.id, monthStart),
      this.usageRows.questionsSince(user.id, monthStart),
    ]);
    return {
      items: usageItems(
        runs,
        days.reduce((sum, { questions }) => sum + questions, 0),
      ),
      questionsToday: days.find(({ day }) => day === today)?.questions ?? 0,
      dailyLimit: this.config.DAILY_QUESTION_LIMIT,
    };
  }

  /** Streamed and not kept. Limited: it decrypts every file of the user. */
  @UseGuards(ThrottlerGuard)
  @Post('export/all')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  exportAll(@CurrentAuth() { user }: RequestAuth): StreamableFile {
    const archive = zip(this.account.export(user.id), this.clock.now());
    return new StreamableFile(Readable.from(archive), {
      type: 'application/zip',
      disposition: 'attachment; filename="consilium.zip"',
    });
  }

  @UseGuards(ThrottlerGuard)
  @Delete('account')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentAuth() { user }: RequestAuth,
    @Body(new ZodValidationPipe(accountDeleteSchema)) body: AccountDelete,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.account.delete(user.id, body.password);
    this.cookies.clear(res);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [AccountController],
  providers: [AccountService, AccountRepository, UsageRepository, Clock],
  exports: [AccountService],
})
export class AccountModule {}
