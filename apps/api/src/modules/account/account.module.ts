import { Controller, Get, Inject, Module } from '@nestjs/common';
import type { UsageDto } from '@consilium/shared';
import { Clock } from '../../common/clock';
import { APP_CONFIG, type AppConfig } from '../../config/config.module';
import type { RequestAuth } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { dayOf } from '../conversations/day';
import { usageItems } from './usage';
import { UsageRepository } from './usage.repository';

@Controller()
export class AccountController {
  constructor(
    private readonly usageRows: UsageRepository,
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
}

@Module({
  controllers: [AccountController],
  providers: [UsageRepository, Clock],
})
export class AccountModule {}
